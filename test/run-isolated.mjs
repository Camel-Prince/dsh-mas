#!/usr/bin/env node
import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, readdir, realpath, rm, mkdtemp, mkdir, writeFile, access } from 'node:fs/promises'
import { constants as fsConstants } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const here = path.dirname(fileURLToPath(import.meta.url))
const bundleDir = path.resolve(here, '..')
const keep = process.argv.includes('--keep')
const temporaryRoot = await mkdtemp(path.join(tmpdir(), 'dsh-mas-verify-'))
const home = path.join(temporaryRoot, 'home')
const repo = path.join(temporaryRoot, 'repo')
const profile = 'mas-verify'
const overlay = path.join(temporaryRoot, 'overlay.yml')
const ids = path.join(temporaryRoot, 'ids.json')
let activeServer
let canonicalRepo = repo

function log(message) {
  process.stdout.write(`[dsh-mas-test] ${message}\n`)
}

async function installedDshRoot() {
  const commandNames = process.platform === 'win32'
    ? ['dsh.cmd', 'dsh.exe', 'dsh']
    : ['dsh']
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    for (const commandName of commandNames) {
      const executable = path.join(dir, commandName)
      try {
        await access(executable, fsConstants.X_OK)
      } catch {
        continue
      }
      let current = path.dirname(await realpath(executable))
      while (true) {
        try {
          const manifest = JSON.parse(await readFile(path.join(current, 'package.json'), 'utf8'))
          if (manifest.name === '@deepseek-ai/dsh') return current
        } catch {
          // Keep walking up toward a package root.
        }
        const parent = path.dirname(current)
        if (parent === current) break
        current = parent
      }
    }
  }
  const globalRoot = (await run('npm', ['root', '-g'])).stdout.trim()
  const fallback = path.join(globalRoot, '@deepseek-ai', 'dsh')
  const manifest = JSON.parse(await readFile(path.join(fallback, 'package.json'), 'utf8'))
  assert.equal(manifest.name, '@deepseek-ai/dsh')
  return fallback
}

async function localZodTarball() {
  // DSH 0.3.0-rc.3 already depends on zod 4.6.6. Reuse the matching copy
  // shipped with the installed host as a local override so the isolated
  // tarball install never needs a package registry.
  const dshRoot = await installedDshRoot()
  const zodManifestPath = createRequire(path.join(dshRoot, 'package.json')).resolve('zod/package.json')
  const zodManifest = JSON.parse(await readFile(zodManifestPath, 'utf8'))
  const bundleManifest = JSON.parse(await readFile(path.join(bundleDir, 'package.json'), 'utf8'))
  assert.equal(zodManifest.version, bundleManifest.dependencies.zod,
    'the installed DSH must carry the zod version declared by dsh-mas for an offline test')
  const zodDir = path.dirname(zodManifestPath)
  const zodPackDir = path.join(temporaryRoot, 'zod-pack')
  await mkdir(zodPackDir)
  await run('npm', ['pack', zodDir, '--silent', '--ignore-scripts'], { cwd: zodPackDir })
  const name = (await readdir(zodPackDir)).find(entry => entry.startsWith('zod-') && entry.endsWith('.tgz'))
  assert.ok(name, 'npm pack did not produce a local zod tarball')
  return path.join(zodPackDir, name)
}

async function run(command, args, options = {}) {
  try {
    return await exec(command, args, {
      cwd: options.cwd,
      env: options.env,
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      timeout: 120_000,
    })
  } catch (error) {
    const detail = error?.stderr || error?.stdout || error?.message || String(error)
    throw new Error(`${command} ${args.join(' ')} failed:\n${detail}`)
  }
}

function startServer(stage) {
  const result = path.join(temporaryRoot, `result-${stage}.json`)
  const logPath = path.join(temporaryRoot, `server-${stage}.log`)
  const env = {
    ...process.env,
    DSH_HOME: home,
    MAS_TEST_STAGE: stage,
    MAS_TEST_RESULT: result,
    MAS_TEST_IDS: ids,
    MAS_TEST_REPO: canonicalRepo,
  }
  const server = spawn('dsh', [
    '--profile', profile,
    '--patch', overlay,
    '--no-open',
    '--port', '0',
  ], { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  const output = []
  server.stdout.on('data', chunk => output.push(String(chunk)))
  server.stderr.on('data', chunk => output.push(String(chunk)))
  activeServer = server
  return { server, result, logPath, output }
}

async function waitForResult(runState, deadlineMs = 60_000) {
  const deadline = Date.now() + deadlineMs
  while (Date.now() < deadline) {
    if (runState.server.exitCode !== null) {
      throw new Error(`server exited early (${runState.server.exitCode}):\n${runState.output.join('')}`)
    }
    try {
      await access(runState.result)
      return JSON.parse(await readFile(runState.result, 'utf8'))
    } catch {
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }
  throw new Error(`timed out waiting for ${runState.result}:\n${runState.output.join('')}`)
}

async function stopServer(runState) {
  const { server } = runState
  if (server.exitCode !== null) return
  try {
    process.kill(-server.pid, 'SIGTERM')
  } catch {
    return
  }
  await Promise.race([
    new Promise(resolve => server.once('exit', resolve)),
    new Promise(resolve => setTimeout(resolve, 8000)),
  ])
  if (server.exitCode === null) {
    try {
      process.kill(-server.pid, 'SIGKILL')
    } catch {
      // already gone
    }
    await new Promise(resolve => server.once('exit', resolve))
  }
  await writeFile(runState.logPath, runState.output.join(''))
  if (server.exitCode !== 0) {
    throw new Error(`server for ${runState.result} exited ${server.exitCode}:\n${runState.output.join('')}`)
  }
}

async function runStage(stage) {
  const runState = startServer(stage)
  try {
    const result = await waitForResult(runState)
    if (result.fatal) throw new Error(result.fatal)
    return result
  } finally {
    await stopServer(runState)
    activeServer = undefined
  }
}

function assertStageA(a) {
  assert.equal(a.super.agentPreset, 'mas-super')
  assert.equal(a.super.parentSession, null)
  assert.equal(a.super.origin, null)
  assert.equal(a.super.hasSourceWriteTool, false)
  assert.equal(a.super.hasBashTool, false)
  assert.equal(a.super.hasGitHubTool, true)
  assert.equal(a.worker.agentPreset, 'mas-worker')
  assert.equal(a.worker.parentSession, null)
  assert.equal(a.worker.origin, null)
  assert.equal(a.workers.length, 2)
  assert.deepEqual(a.workers.map(worker => worker.agentPreset), ['mas-worker', 'mas-worker'])
  assert.ok(Object.values(a.worker.coreDevTools).every(Boolean), JSON.stringify(a.worker.coreDevTools))
  assert.equal(a.teamList.members.length, 2)
  assert.equal(a.teamList.members.some(member => member.role === 'ui-owner'), true)
  assert.equal(a.teamList.members.some(member => member.role === 'method-owner'), true)
  assert.notEqual(a.permissions.super, 'danger-full-access')
  assert.equal(a.permissions.worker1, 'danger-full-access')
  assert.equal(a.permissions.worker2, 'danger-full-access')
  assert.equal(a.workspace.superMember, true)
  assert.equal(a.workspace.worker1Member, true)
  assert.equal(a.workspace.worker2Member, true)
  assert.deepEqual(a.domains, {
    roster: 'dsh_mas_roster',
    supers: 'dsh_mas_supers',
  })
  assert.equal(a.create[0].workspace_id, a.workspace.id)
  assert.equal(a.create[1].workspace_id, a.workspace.id)
  assert.equal(a.create[0].name, 'ui-owner')
  assert.equal(a.create[1].name, 'Method integration')
  assert.equal(a.titles.worker1, 'ui-owner')
  assert.equal(a.titles.worker2, 'Method integration')
  assert.equal(a.rename.name, 'UI implementation')
  assert.equal(a.teamListAfterRename.members.find(member => member.role === 'ui-owner').name, 'UI implementation')
  assert.equal(a.send1.to, 'ui-owner')
  assert.equal(a.peerMessage.to, 'method-owner')
  assert.equal(a.report.to, 'super')
  assert.equal(a.toolsCheck.writeExists, true)
  assert.equal(a.toolsCheck.bashExists, true)
  assert.equal(a.worktree.enter, 'ok')
  assert.equal(a.worktree.exit, 'ok')
  assert.equal(a.worktree.exitedToRepo, true)
  assert.match(a.worktree.cwdAfterEnter, /\.agents\/worktrees\/impl-test-task$/)
  assert.equal(a.helper.start.kind, 'activation')
  assert.equal(a.helper.view.agentPreset, 'mas-helper')
  assert.equal(a.helper.view.parentSession, a.ids.worker2Id)
  assert.equal(a.helper.view.origin, 'subagent')
  assert.equal(a.helper.view.permission, 'danger-full-access')
  assert.equal(a.helper.view.hasMasTeamTool, false)
  if (process.env.MAS_TEST_GITHUB) {
    assert.equal(a.githubRead.isError, false)
    assert.equal(a.githubRead.sample.number, Number(process.env.MAS_TEST_GITHUB))
  }
}

function assertStageB(b, idsResult) {
  assert.equal(b.super.id, idsResult.superId)
  assert.equal(b.worker.id, idsResult.worker1Id)
  assert.equal(b.worker.agentPreset, 'mas-worker')
  assert.equal(b.teamList.members.some(member => member.role === 'ui-owner'), true)
  assert.equal(b.teamList.members.some(member => member.role === 'method-owner'), true)
  assert.equal(b.sendAfterRestart.target_session_id, idsResult.worker1Id)
  assert.equal(b.workspaceContainsWorker, true)
  assert.equal(b.permissionAfterRestart, 'danger-full-access')
  assert.equal(b.titleAfterRestart, 'UI implementation')
  assert.equal(b.teamList.members.find(member => member.role === 'ui-owner').name, 'UI implementation')
}

function assertStageC(c, idsResult, workspaceId) {
  assert.equal(c.retire.value.status, 'retired')
  assert.equal(c.messageToRetired.isError, true)
  assert.equal(c.replace.value.status, 'active')
  assert.equal(c.replace.value.role, 'method-owner')
  assert.equal(c.replace.value.previous_session_id, idsResult.worker2Id)
  assert.notEqual(c.replace.value.session_id, idsResult.worker2Id)
  assert.equal(c.replace.value.workspace_id, workspaceId)
  assert.equal(c.replace.value.name, 'Method integration')
  assert.equal(c.permissionAfterReplace, 'danger-full-access')
}

function assertStageD(d) {
  assert.deepEqual(d.currentWorker.visibleAdminTools, [])
  assert.deepEqual(d.currentWorker.visibleTeamTools.sort(), ['mas_message', 'mas_team_list'])
  assert.equal(d.adminAttempt.isError, true)
  assert.match(d.serviceRejection, /only a mas-super session/)
  assert.equal(d.replacementGotMessage, true)
  assert.equal(d.oldSessionGotMessage, false)
}

function assertStageE(e) {
  assert.equal(e.attempts.filter(attempt => !attempt.isError).length, 1)
  assert.equal(e.attempts.filter(attempt => attempt.isError).length, 1)
  assert.equal(e.activeRaceOwners, 1)
  assert.match(e.attempts.find(attempt => attempt.isError).error, /already exists/)
}

function assertStageF(f) {
  assert.notEqual(f.beforePreset, 'mas-super')
  assert.equal(f.selected, 'mas-super')
  assert.equal(f.afterPreset, 'mas-super')
  assert.equal(f.teamList.you.kind, 'super')
  assert.equal(f.teamList.members.length, 0)
  assert.equal(f.create.role, 'switch-owner')
  assert.equal(f.create.status, 'active')
  assert.equal(f.workspace.containsSuper, true)
  assert.equal(f.workspace.containsWorker, true)
  assert.equal(f.workerPermission, 'danger-full-access')
  assert.equal(f.workerTitle, 'switch-owner')
  assert.equal(f.superTools.includes('bash'), false)
}

function assertStageG(g) {
  assert.equal(g.strategistPreset, 'mas-strategist')
  assert.equal(g.strategist.agentPreset, 'mas-strategist')
  assert.equal(g.strategistTools.includes('mas_super_start'), true)
  assert.equal(g.strategistTools.includes('mas_super_list'), true)
  assert.equal(g.strategistTools.includes('mas_super_message'), true)
  assert.equal(g.strategistTools.includes('mas_worker_create'), false)
  assert.equal(g.strategistTools.includes('bash'), false)
  assert.equal(g.strategistTools.includes('write'), false)
  assert.equal(g.super.agentPreset, 'mas-super')
  assert.equal(g.superPreset, 'mas-super')
  assert.equal(g.super.parentSession, null)
  assert.equal(g.super.origin, null)
  assert.equal(g.superTools.includes('mas_worker_create'), true)
  assert.equal(g.superTools.includes('mas_advisor_message'), true)
  assert.equal(g.superTools.includes('bash'), false)
  assert.equal(g.superTools.includes('write'), false)
  assert.equal(g.superTools.includes('ask_user_question'), false)
  assert.equal(g.superTitle, 'Strategist-created Super')
  assert.equal(g.promptDelivered, true)
  assert.equal(g.advisorReport.to, 'strategist')
  assert.equal(g.advisorReportDelivered, true)
  assert.equal(g.followUpDelivered, true)
  assert.equal(g.list.you.kind, 'strategist')
  assert.equal(g.list.supers.some(entry => entry.stage === 'ladder-super-probe' && entry.session_id === g.super.id), true)
  assert.equal(g.workspaceContainsSuper, true)
  assert.equal(g.declined.started, false)
  assert.equal(g.declined.reason, 'user_declined')
  assert.equal(g.listAfterDecline.supers.length, 0)
  assert.equal(g.superAgentsAfterDecline, g.superAgentsBefore)
  assert.equal(g.superAgentsAfterStart, g.superAgentsBefore + 1)
  assert.equal(g.startQuestions.length, 2)
  for (const question of g.startQuestions) {
    assert.equal(question.intent.kind, 'approval')
    assert.equal(question.intent.approve, 'Approve and start')
    assert.equal(question.intent.reject, 'Not now')
    assert.deepEqual(question.options, ['Approve and start', 'Not now'])
    assert.match(question.question, /ladder-super-probe/)
    assert.ok(question.detail.includes('mas_super_start'))
    assert.ok(question.detail.includes('"stage": "ladder-super-probe"'))
    assert.ok(question.detail.includes('"name": "Strategist-created Super"'))
    assert.ok(question.detail.includes('Stage brief forwarded by the Strategist: follow the protocol and begin.'))
    assert.deepEqual(question.stagesAtQuestion, [])
    assert.equal(question.superAgentsAtQuestion, g.superAgentsBefore)
  }
  assert.equal(g.startQuestions[0].answered, 'Not now')
  assert.equal(g.startQuestions[1].answered, 'Approve and start')
  assert.equal(g.start.started, true)
  assert.equal(g.start.approved_at > 0, true)
  assert.ok(g.start.approved_at <= g.start.created_at)
  assert.equal(g.start.brief_sha256, createHash('sha256').update('Stage brief forwarded by the Strategist: follow the protocol and begin.').digest('hex'))
  assert.equal(g.duplicate.isError, true)
  assert.match(g.duplicate.error, /already has a super/)
  assert.equal(g.strategistWorker.isError, true)
  assert.equal(g.superStart.isError, true)
  assert.match(g.serviceReject, /only a mas-strategist/)
}

function assertStageH(h) {
  assert.equal(h.strategistPreset, 'mas-strategist')
  assert.equal(h.superPreset, 'mas-super')
  assert.equal(h.list.supers.some(entry => entry.stage === 'ladder-super-probe'), true)
  assert.equal(h.followUpDelivered, true)
  assert.equal(h.advisorReportDelivered, true)
}

try {
  log(`temporary root: ${temporaryRoot}`)
  await mkdir(home, { recursive: true })
  await mkdir(repo, { recursive: true })

  await run('git', ['init', '-q'], { cwd: repo })
  await run('git', ['config', 'user.name', 'MAS Test'], { cwd: repo })
  await run('git', ['config', 'user.email', 'mas-test@example.invalid'], { cwd: repo })
  await writeFile(path.join(repo, 'README.md'), '# MAS integration fixture\n')
  await run('git', ['add', 'README.md'], { cwd: repo })
  await run('git', ['commit', '-q', '-m', 'fixture baseline'], { cwd: repo })
  await run('git', ['remote', 'add', 'origin', 'https://github.com/example/dsh-mas-fixture.git'], { cwd: repo })
  canonicalRepo = await realpath(repo)

  const packDir = path.join(temporaryRoot, 'pack')
  await mkdir(packDir)
  await run('npm', ['pack', '--silent', '--pack-destination', packDir], { cwd: bundleDir })
  const tarballName = (await readdir(packDir)).find(name => name.endsWith('.tgz'))
  assert.ok(tarballName, 'npm pack did not produce a tarball')
  const tarball = path.join(packDir, tarballName)

  await run('dsh', ['--profile', profile, '--from-default-profile', 'web', '--dump-config'], {
    env: { ...process.env, DSH_HOME: home },
  })
  const workspaceConfig = path.join(home, 'profiles', profile, 'pnpm-workspace.yaml')
  const existingWorkspaceConfig = await readFile(workspaceConfig, 'utf8')
  assert.equal(/^\s*overrides:/m.test(existingWorkspaceConfig), false,
    'the isolated profile unexpectedly defines pnpm overrides')
  const zodTarball = await localZodTarball()
  await writeFile(workspaceConfig, [
    existingWorkspaceConfig.trimEnd(),
    '',
    'overrides:',
    `  zod: ${JSON.stringify(`file:${zodTarball}`)}`,
    '',
  ].join('\n'))
  await run('dsh', ['plugin', '--profile', profile, 'add', tarball], {
    env: {
      ...process.env,
      DSH_HOME: home,
      npm_config_offline: 'true',
      npm_config_store_dir: path.join(temporaryRoot, 'pnpm-store'),
    },
  })
  log('tarball installed with package-manager offline mode; zod override came from installed DSH')

  await writeFile(overlay, [
    '- id: agent-default-model',
    '  config:',
    '    provider: mas-test-mock',
    '    model: mock',
    '',
    '- insert:',
    '    - id: dsh-mas-test-mock',
    '      name: "dsh-mas/test-mock"',
    '    - id: dsh-mas-test-probe',
    `      name: ${JSON.stringify(path.join(here, 'probe.js'))}`,
    '',
  ].join('\n'))

  const a = await runStage('A')
  assert.equal(a.stage, 'A')
  assertStageA(a)
  log(`stage A passed: super ${a.super.id}, workers ${a.ids.worker1Id} and ${a.ids.worker2Id}`)

  const b = await runStage('B')
  assert.equal(b.stage, 'B')
  assertStageB(b, a.ids)
  log('stage B passed: roster and worker Session survive a DSH process restart')

  const c = await runStage('C')
  assert.equal(c.stage, 'C')
  assertStageC(c, a.ids, a.workspace.id)
  log('stage C passed: retire and replace enforce the role lifecycle')

  const d = await runStage('D')
  assert.equal(d.stage, 'D')
  assertStageD(d)
  log('stage D passed: worker keeps development tools but not super-only administration')

  const e = await runStage('E')
  assert.equal(e.stage, 'E')
  assertStageE(e)
  log('stage E passed: concurrent role creation yields exactly one active worker')

  const f = await runStage('F')
  assert.equal(f.stage, 'F')
  assertStageF(f)
  log('stage F passed: a blank Standard session that selects MAS Super before its first turn works as super')

  const g = await runStage('G')
  assert.equal(g.stage, 'G')
  assertStageG(g)
  log('stage G passed: a strategist creates a mas-super in code and sends the agreed brief')

  const h = await runStage('H')
  assert.equal(h.stage, 'H')
  assertStageH(h)
  log('stage H passed: strategist/super relationship survives a DSH process restart')

  log('all isolated MAS tests passed')
} catch (error) {
  console.error(`[dsh-mas-test] FAILED: ${error?.stack ?? error}`)
  console.error(`[dsh-mas-test] temporary files kept at ${temporaryRoot}`)
  process.exitCode = 1
} finally {
  if (activeServer !== undefined && activeServer.exitCode === null) {
    try { process.kill(-activeServer.pid, 'SIGKILL') } catch {}
  }
  if (!keep && process.exitCode !== 1) {
    await rm(temporaryRoot, { recursive: true, force: true })
  }
}
