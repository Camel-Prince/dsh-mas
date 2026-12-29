import { readFile, writeFile } from 'node:fs/promises'
import { access } from 'node:fs/promises'

export const name = 'dsh-mas-impl-probe'
export const inject = ['tools', 'sessionController', 'agents', 'sessionQuery', 'workingDirectory']

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let callSerial = 0
let masStartDecision
const masStartQuestions = []

function superAgentCount(ctx) {
  const presets = ctx.get('agentPresets')
  return ctx.agents.list().filter(agent => presets.presetForSession(agent.session) === 'mas-super').length
}

function recordStartQuestion(ctx, request, question, answerLabel) {
  let stagesAtQuestion
  try {
    stagesAtQuestion = ctx.get('masTeam').listSupers(request.agent).supers.map(entry => entry.stage)
  } catch {
    stagesAtQuestion = null
  }
  masStartQuestions.push({
    id: question.id,
    header: question.header ?? null,
    question: question.question,
    detail: question.detail ?? null,
    options: (question.options ?? []).map(option => option.label),
    intent: question.intent ?? null,
    answered: answerLabel,
    stagesAtQuestion,
    superAgentsAtQuestion: superAgentCount(ctx),
  })
}

async function withTimeout(promise, ms, label) {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`timeout: ${label}`)), ms) }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

async function invoke(ctx, agent, name, args) {
  const batch = await ctx.tools.execute({
    calls: [{
      type: 'tool-call',
      id: `impl_probe_${++callSerial}`,
      name,
      arguments: JSON.stringify(args),
    }],
    signal: new AbortController().signal,
    agent,
  })
  const result = batch.results[0]?.result
  if (result === undefined) return { isError: true, error: `${name}: no result` }
  return result.isError
    ? { isError: true, error: result.error?.message ?? JSON.stringify(result.error) }
    : { isError: false, value: result.value }
}

function headerView(agent) {
  const h = agent.session.header
  return {
    id: h.id,
    cwd: h.cwd ?? null,
    agentPreset: h.agentPreset ?? null,
    parentSession: h.parentSession ?? null,
    origin: h.origin ?? null,
    delegationDepth: h.delegationDepth ?? 0,
    isSeeded: h.isSeeded,
  }
}

function namesFor(ctx, agent) {
  return ctx.tools.getAll(agent).map(tool => tool.name).sort()
}

function parse(value) {
  if (typeof value === 'string') return JSON.parse(value)
  return value
}

async function waitForAgent(ctx, predicate, ms = 5000) {
  const deadline = Date.now() + ms
  while (Date.now() < deadline) {
    const found = ctx.agents.list().find(predicate)
    if (found !== undefined) return found
    await sleep(50)
  }
  return undefined
}

async function runA(ctx) {
  const repo = process.env.MAS_TEST_REPO
  const workspaceRegistry = ctx.get('workspaceRegistry')
  const workspace = await workspaceRegistry.resolveByPath(repo)
    ?? await workspaceRegistry.create(repo, 'MAS integration fixture')
  const superCreated = await ctx.sessionController.create({
    workspaceId: workspace.id,
    agentPreset: 'mas-super',
  })
  let superAgent = ctx.agents.get(superCreated.sessionId)
  for (let i = 0; superAgent === undefined && i < 50; i++) {
    await sleep(50)
    superAgent = ctx.agents.get(superCreated.sessionId)
  }
  if (superAgent === undefined) throw new Error('super agent not live')

  const superTools = namesFor(ctx, superAgent)
  const create1 = await invoke(ctx, superAgent, 'mas_worker_create', {
    role: 'ui-owner',
    context_boundary: 'Owns the shared task-detail UI contract across MAS methods.',
    cwd: repo,
  })
  if (create1.isError) throw new Error(`create ui-owner: ${create1.error}`)
  const create2 = await invoke(ctx, superAgent, 'mas_worker_create', {
    role: 'method-owner',
    name: 'Method integration',
    context_boundary: 'Owns the common MAS method registration and integration interfaces.',
    cwd: repo,
  })
  if (create2.isError) throw new Error(`create method-owner: ${create2.error}`)
  const worker1Id = parse(create1.value).session_id
  const worker2Id = parse(create2.value).session_id
  let worker1 = ctx.agents.get(worker1Id)
  let worker2 = ctx.agents.get(worker2Id)
  for (let i = 0; (worker1 === undefined || worker2 === undefined) && i < 50; i++) {
    await sleep(50)
    worker1 = ctx.agents.get(worker1Id)
    worker2 = ctx.agents.get(worker2Id)
  }
  if (worker1 === undefined || worker2 === undefined) throw new Error('workers not live')

  const workerTools = namesFor(ctx, worker1)
  const list = await invoke(ctx, superAgent, 'mas_team_list', {})
  if (list.isError) throw new Error(`team list: ${list.error}`)

  const send1 = await invoke(ctx, superAgent, 'mas_message', {
    to: 'ui-owner',
    message: 'You own the shared task-detail UI. Keep the UI contract across methods.',
  })
  if (send1.isError) throw new Error(`send1: ${send1.error}`)
  await sleep(100)
  await withTimeout(worker1.whenIdle(), 10000, 'ui-owner idle')

  const peer = await invoke(ctx, worker1, 'mas_message', {
    to: 'method-owner',
    message: 'Please confirm the shared method interface names before I change the task-detail UI.',
  })
  if (peer.isError) throw new Error(`peer message: ${peer.error}`)
  await sleep(100)
  await withTimeout(worker2.whenIdle(), 10000, 'method-owner idle')

  const report = await invoke(ctx, worker1, 'mas_message', {
    to: 'super',
    message: 'UI task context loaded; I will keep the common interface in the issue.',
  })
  if (report.isError) throw new Error(`worker report: ${report.error}`)
  await sleep(100)
  await withTimeout(superAgent.whenIdle(), 10000, 'super idle')

  const write = await invoke(ctx, worker1, 'write', {
    file_path: 'worker-write.txt',
    content: 'worker write through DSH tool\n',
  })
  const writeExists = await access(`${repo}/worker-write.txt`).then(() => true, () => false)

  const bash = await invoke(ctx, worker1, 'bash', {
    description: 'Verify worker can execute a shell command',
    command: `printf 'bash-ok\\n' > worker-bash.txt`,
  })
  const bashExists = await access(`${repo}/worker-bash.txt`).then(() => true, () => false)

  const enter = await invoke(ctx, worker1, 'enter_worktree', { name: 'impl-test-task' })
  const cwdAfterEnter = ctx.workingDirectory.get(worker1.session)
  const exit = await invoke(ctx, worker1, 'exit_worktree', {})
  const cwdAfterExit = ctx.workingDirectory.get(worker1.session)

  const helperStart = await invoke(ctx, worker2, 'subagent', {
    description: 'Check a bounded interface note',
    prompt: 'Read the interface note and return one sentence. This is a helper feasibility probe.',
  })
  const helper = await waitForAgent(ctx, agent =>
    agent.session.header.parentSession === worker2Id && agent.session.header.origin === 'subagent')
  const helperView = helper === undefined ? null : {
    ...headerView(helper),
    hasMasTeamTool: Boolean(ctx.tools.get('mas_message', helper)),
    permission: ctx.get('permissionPresets').current(helper.session),
  }

  const ghRead = process.env.MAS_TEST_GITHUB
    ? await invoke(ctx, superAgent, 'mas_github_read', {
        kind: 'issue',
        number: Number(process.env.MAS_TEST_GITHUB),
      })
    : null
  const workspaceNow = ctx.get('workspaceRegistry').get(workspace.id)
  const permissionPresets = ctx.get('permissionPresets')
  const masTeam = ctx.get('masTeam')
  const titles = {
    worker1: ctx.get('sessionTitle').get(worker1.session)?.title ?? null,
    worker2: ctx.get('sessionTitle').get(worker2.session)?.title ?? null,
  }
  const rename = await invoke(ctx, superAgent, 'mas_worker_rename', {
    role: 'ui-owner',
    name: 'UI implementation',
  })
  const listAfterRename = await invoke(ctx, superAgent, 'mas_team_list', {})

  return {
    super: { ...headerView(superAgent), toolCount: superTools.length, hasSourceWriteTool: superTools.includes('write'), hasBashTool: superTools.includes('bash'), hasGitHubTool: superTools.includes('mas_github_read') },
    worker: { ...headerView(worker1), toolCount: workerTools.length, coreDevTools: {
      bash: workerTools.includes('bash'),
      read: workerTools.includes('read'),
      write: workerTools.includes('write'),
      edit: workerTools.includes('edit'),
      search: workerTools.includes('grep'),
      glob: workerTools.includes('glob'),
      subagent: workerTools.includes('subagent'),
      worktree: workerTools.includes('enter_worktree'),
      team: workerTools.includes('mas_message'),
    } },
    workers: [headerView(worker1), headerView(worker2)],
    create: [parse(create1.value), parse(create2.value)],
    teamList: parse(list.value),
    titles,
    rename: rename.isError ? rename : parse(rename.value),
    teamListAfterRename: listAfterRename.isError ? listAfterRename : parse(listAfterRename.value),
    send1: parse(send1.value),
    peerMessage: parse(peer.value),
    report: parse(report.value),
    toolsCheck: { write: write.isError ? write : 'ok', writeExists, bash: bash.isError ? bash : 'ok', bashExists },
    worktree: { enter: enter.isError ? enter : 'ok', cwdAfterEnter, exit: exit.isError ? exit : 'ok', cwdAfterExit, exitedToRepo: cwdAfterExit === repo },
    helper: { start: helperStart.isError ? helperStart : helperStart.value, view: helperView },
    permissions: {
      super: permissionPresets.current(superAgent.session),
      worker1: permissionPresets.current(worker1.session),
      worker2: permissionPresets.current(worker2.session),
    },
    workspace: {
      id: workspace.id,
      path: workspace.path,
      superMember: workspaceNow.sessionIds.includes(superAgent.id),
      worker1Member: workspaceNow.sessionIds.includes(worker1Id),
      worker2Member: workspaceNow.sessionIds.includes(worker2Id),
    },
    githubRead: ghRead === null ? null : {
      isError: ghRead.isError,
      error: ghRead.error,
      sample: ghRead.isError ? null : {
        number: JSON.parse(ghRead.value).number,
        title: JSON.parse(ghRead.value).title,
        state: JSON.parse(ghRead.value).state,
      },
    },
    domains: {
      roster: masTeam.domain.name,
      supers: masTeam.superRegistry.name,
    },
    ids: { superId: superAgent.id, worker1Id, worker2Id },
  }
}

async function runB(ctx, ids) {
  const sw = await ctx.sessionController.resolveAgent(ids.superId)
  const w1 = await ctx.sessionController.resolveAgent(ids.worker1Id)
  const w2 = await ctx.sessionController.resolveAgent(ids.worker2Id)
  if ('error' in sw) throw sw.error
  if ('error' in w1) throw w1.error
  if ('error' in w2) throw w2.error
  const superAgent = sw.agent
  const worker1 = w1.agent
  const worker2 = w2.agent
  const toolsAfterRestart = namesFor(ctx, worker1)
  const list = await invoke(ctx, superAgent, 'mas_team_list', {})
  if (list.isError) throw new Error(`team list after restart: ${list.error}`)
  const listed = parse(list.value)
  const listedWorker = listed.members.find(member => member.role === 'ui-owner')
  const workspaceContainsWorker = typeof listedWorker?.workspace_id === 'string'
    && Boolean(ctx.get('workspaceRegistry').get(listedWorker.workspace_id)?.sessionIds.includes(ids.worker1Id))
  const send = await invoke(ctx, superAgent, 'mas_message', {
    to: 'ui-owner',
    message: 'After restart: continue with the same role.',
  })
  if (send.isError) throw new Error(`send after restart: ${send.error}`)
  await sleep(100)
  await withTimeout(worker1.whenIdle(), 10000, 'worker idle after restart')
  const permissionAfterRestart = ctx.get('permissionPresets').current(worker1.session)
  const titleAfterRestart = ctx.get('sessionTitle').get(worker1.session)?.title ?? null
  return {
    super: headerView(superAgent),
    worker: headerView(worker1),
    workerToolCount: toolsAfterRestart.length,
    teamList: parse(list.value),
    workspaceContainsWorker,
    sendAfterRestart: parse(send.value),
    permissionAfterRestart,
    titleAfterRestart,
  }
}

async function runC(ctx, ids) {
  const sw = await ctx.sessionController.resolveAgent(ids.superId)
  if ('error' in sw) throw sw.error
  const superAgent = sw.agent
  const retire = await invoke(ctx, superAgent, 'mas_worker_retire', { role: 'ui-owner' })
  const afterRetire = await invoke(ctx, superAgent, 'mas_message', { to: 'ui-owner', message: 'should not route' })
  const replace = await invoke(ctx, superAgent, 'mas_worker_replace', { role: 'method-owner' })
  let permissionAfterReplace = null
  if (!replace.isError) {
    const w = await ctx.sessionController.resolveAgent(JSON.parse(replace.value).session_id)
    if ('agent' in w) permissionAfterReplace = ctx.get('permissionPresets').current(w.agent.session)
  }
  return {
    retire: retire.isError ? retire : { isError: false, value: JSON.parse(retire.value) },
    messageToRetired: afterRetire,
    replace: replace.isError ? replace : { isError: false, value: JSON.parse(replace.value) },
    permissionAfterReplace,
  }
}

async function runD(ctx, ids) {
  const sw = await ctx.sessionController.resolveAgent(ids.superId)
  if ('error' in sw) throw sw.error
  const superAgent = sw.agent
  const team = parse((await invoke(ctx, superAgent, 'mas_team_list', {})).value)
  const methodRecord = team.members.find(member => member.role === 'method-owner')
  const ww = await ctx.sessionController.resolveAgent(methodRecord.session_id)
  if ('error' in ww) throw ww.error
  const workerAgent = ww.agent
  const workerTools = namesFor(ctx, workerAgent)
  const adminAttempt = await invoke(ctx, workerAgent, 'mas_worker_create', {
    role: 'unauthorized-probe',
    cwd: process.env.MAS_TEST_REPO,
  })
  let serviceRejection
  try {
    await ctx.get('masTeam').createWorker(workerAgent, { role: 'unauthorized-service-probe' })
    serviceRejection = 'unexpected-success'
  } catch (error) {
    serviceRejection = error instanceof Error ? error.message : String(error)
  }
  const send = await invoke(ctx, superAgent, 'mas_message', {
    to: 'method-owner',
    message: 'after replacement only the new session should receive this',
  })
  await sleep(100)
  if (!('error' in ww)) await withTimeout(ww.agent.whenIdle(), 10000, 'replacement worker idle')
  const newSnap = await ctx.sessionQuery.readSession(methodRecord.session_id)
  const oldSnap = await ctx.sessionQuery.readSession(methodRecord.previous_session_id)
  return {
    currentWorker: {
      ...headerView(workerAgent),
      visibleAdminTools: workerTools.filter(tool => ['mas_worker_create', 'mas_worker_replace', 'mas_worker_retire'].includes(tool)),
      visibleTeamTools: workerTools.filter(tool => ['mas_team_list', 'mas_message'].includes(tool)),
    },
    adminAttempt,
    serviceRejection,
    sendAfterReplace: send.isError ? send : parse(send.value),
    replacementGotMessage: newSnap.events.some(e => JSON.stringify(e.data).includes('after replacement only the new session')),
    oldSessionGotMessage: oldSnap.events.some(e => JSON.stringify(e.data).includes('after replacement only the new session')),
  }
}

async function runE(ctx, ids) {
  const sw = await ctx.sessionController.resolveAgent(ids.superId)
  if ('error' in sw) throw sw.error
  const superAgent = sw.agent
  const args = {
    role: 'race-owner',
    cwd: process.env.MAS_TEST_REPO,
    context_boundary: 'Concurrent role creation should result in exactly one active worker.',
  }
  const attempts = await Promise.all([
    invoke(ctx, superAgent, 'mas_worker_create', args),
    invoke(ctx, superAgent, 'mas_worker_create', args),
  ])
  const team = parse((await invoke(ctx, superAgent, 'mas_team_list', {})).value)
  return {
    attempts: attempts.map(result => result.isError ? { isError: true, error: result.error } : { isError: false, role: parse(result.value).role, session_id: parse(result.value).session_id }),
    activeRaceOwners: team.members.filter(member => member.role === 'race-owner' && member.status === 'active').length,
  }
}

async function runF(ctx) {
  const workspace = await ctx.get('workspaceRegistry').resolveByPath(process.env.MAS_TEST_REPO)
  const created = await ctx.sessionController.create({ workspaceId: workspace.id })
  let agent = ctx.agents.get(created.sessionId)
  for (let i = 0; agent === undefined && i < 50; i++) {
    await sleep(50)
    agent = ctx.agents.get(created.sessionId)
  }
  if (agent === undefined) throw new Error('blank session agent not live')
  const beforePreset = ctx.get('agentPresets').presetForSession(agent.session)
  const headerBefore = agent.session.header.agentPreset ?? null
  const workerSelected = await ctx.get('agentPresets').select(agent, 'mas-worker')
  const workerTools = namesFor(ctx, agent)
  const selected = await ctx.get('agentPresets').select(agent, 'mas-super')
  agent = ctx.agents.get(created.sessionId) ?? agent
  const afterPreset = ctx.get('agentPresets').presetForSession(agent.session)
  const superTools = namesFor(ctx, agent)
  const team = await invoke(ctx, agent, 'mas_team_list', {})
  const create = await invoke(ctx, agent, 'mas_worker_create', {
    role: 'switch-owner',
    context_boundary: 'Created by a session that selected mas-super before its first turn.',
  })
  const teamAfterCreate = await invoke(ctx, agent, 'mas_team_list', {})
  const newMember = !teamAfterCreate.isError
    ? parse(teamAfterCreate.value).members.find(member => member.role === 'switch-owner')
    : undefined
  return {
    createdId: created.sessionId,
    beforePreset,
    headerBefore,
    workerSelected,
    workerTools,
    selected,
    afterPreset,
    superTools,
    teamList: team.isError ? team : parse(team.value),
    create: create.isError ? create : parse(create.value),
    workerTitle: create.isError ? null : ctx.get('sessionTitle').get(ctx.agents.get(parse(create.value).session_id).session)?.title ?? null,
    workerPermission: create.isError ? null : ctx.get('permissionPresets').current(ctx.agents.get(parse(create.value).session_id).session),
    workspace: {
      id: workspace.id,
      containsSuper: workspace.sessionIds.includes(created.sessionId),
      containsWorker: Boolean(newMember)
        && workspace.sessionIds.includes(newMember.session_id),
    },
  }
}

async function readText(ctx, sessionId) {
  const snapshot = await ctx.sessionQuery.readSession(sessionId)
  return JSON.stringify(snapshot.events)
}

async function runG(ctx) {
  const repo = process.env.MAS_TEST_REPO
  const workspace = await ctx.get('workspaceRegistry').resolveByPath(repo)
  const created = await ctx.sessionController.create({ workspaceId: workspace.id, agentPreset: 'mas-strategist' })
  let strategist = ctx.agents.get(created.sessionId)
  for (let i = 0; strategist === undefined && i < 50; i++) {
    await sleep(50)
    strategist = ctx.agents.get(created.sessionId)
  }
  if (strategist === undefined) throw new Error('strategist agent not live')
  const strategistTools = namesFor(ctx, strategist)

  // The user has not approved a start: the tool must ask and create nothing.
  const superAgentsBefore = superAgentCount(ctx)
  masStartDecision = 'reject'
  const declined = await invoke(ctx, strategist, 'mas_super_start', {
    stage: 'ladder-super-probe',
    name: 'Strategist-created Super',
    prompt: 'Stage brief forwarded by the Strategist: follow the protocol and begin.',
  })
  if (declined.isError) throw new Error(`declined start should be a handled result: ${declined.error}`)
  const declinedValue = parse(declined.value)
  const superAgentsAfterDecline = superAgentCount(ctx)
  const listAfterDecline = await invoke(ctx, strategist, 'mas_super_list', {})
  if (listAfterDecline.isError) throw new Error(`list after decline: ${listAfterDecline.error}`)

  // After the user approves the shown command, the same stage may start.
  masStartDecision = 'approve'
  const start = await invoke(ctx, strategist, 'mas_super_start', {
    stage: 'ladder-super-probe',
    name: 'Strategist-created Super',
    prompt: 'Stage brief forwarded by the Strategist: follow the protocol and begin.',
  })
  masStartDecision = undefined
  if (start.isError) throw new Error(`start super: ${start.error}`)
  const started = parse(start.value)
  const superAgentsAfterStart = superAgentCount(ctx)
  let superAgent = ctx.agents.get(started.session_id)
  for (let i = 0; superAgent === undefined && i < 50; i++) {
    await sleep(50)
    superAgent = ctx.agents.get(started.session_id)
  }
  if (superAgent === undefined) throw new Error('started super agent not live')
  const superTools = namesFor(ctx, superAgent)
  await sleep(100)
  await withTimeout(superAgent.whenIdle(), 10000, 'started super idle')
  const superPreset = ctx.get('agentPresets').presetForSession(superAgent.session)
  const superTitle = ctx.get('sessionTitle').get(superAgent.session)?.title ?? null
  const promptDelivered = (await readText(ctx, superAgent.id)).includes('Stage brief forwarded by the Strategist')
  const list = await invoke(ctx, strategist, 'mas_super_list', {})
  if (list.isError) throw new Error(`list supers: ${list.error}`)
  const followUp = await invoke(ctx, strategist, 'mas_super_message', {
    stage: 'ladder-super-probe',
    message: 'Strategist follow-up: please continue.',
  })
  if (followUp.isError) throw new Error(`message super: ${followUp.error}`)
  await sleep(100)
  await withTimeout(superAgent.whenIdle(), 10000, 'started super idle after follow-up')
  const followUpDelivered = (await readText(ctx, superAgent.id)).includes('Strategist follow-up')
  const advisor = await invoke(ctx, superAgent, 'mas_advisor_message', {
    message: 'Super report: the stage has started.',
  })
  if (advisor.isError) throw new Error(`message advisor: ${advisor.error}`)
  await sleep(100)
  await withTimeout(strategist.whenIdle(), 10000, 'strategist idle after report')
  const advisorReportDelivered = (await readText(ctx, strategist.id)).includes('Super report')
  const duplicate = await invoke(ctx, strategist, 'mas_super_start', {
    stage: 'ladder-super-probe',
    prompt: 'should fail as a duplicate',
  })
  const strategistWorker = await invoke(ctx, strategist, 'mas_worker_create', { role: 'should-not-create' })
  const superStart = await invoke(ctx, superAgent, 'mas_super_start', { stage: 'should-not-start', prompt: 'x' })
  let serviceReject
  try {
    await ctx.get('masTeam').startSuper(superAgent, { stage: 'should-not-start-service', prompt: 'x' })
    serviceReject = 'unexpected-success'
  } catch (error) {
    serviceReject = error instanceof Error ? error.message : String(error)
  }
  const ids = JSON.parse(await readFile(idsPath(), 'utf8'))
  await writeFile(idsPath(), JSON.stringify({
    ...ids,
    strategistId: strategist.id,
    ladderSuperId: superAgent.id,
    ladderStage: 'ladder-super-probe',
  }, null, 2))
  return {
    strategist: headerView(strategist),
    strategistPreset: ctx.get('agentPresets').presetForSession(strategist.session),
    strategistTools,
    start: started,
    super: headerView(superAgent),
    superPreset,
    superTitle,
    superTools,
    promptDelivered,
    list: parse(list.value),
    followUp: parse(followUp.value),
    followUpDelivered,
    advisorReport: parse(advisor.value),
    advisorReportDelivered,
    duplicate,
    strategistWorker,
    superStart,
    serviceReject,
    startQuestions: masStartQuestions,
    declined: declinedValue,
    listAfterDecline: parse(listAfterDecline.value),
    superAgentsBefore,
    superAgentsAfterDecline,
    superAgentsAfterStart,
    workspaceContainsSuper: ctx.get('workspaceRegistry').get(workspace.id).sessionIds.includes(superAgent.id),
  }
}

async function runH(ctx) {
  const ids = JSON.parse(await readFile(idsPath(), 'utf8'))
  const s = await ctx.sessionController.resolveAgent(ids.strategistId)
  const p = await ctx.sessionController.resolveAgent(ids.ladderSuperId)
  if ('error' in s) throw s.error
  if ('error' in p) throw p.error
  const strategist = s.agent
  const superAgent = p.agent
  const list = await invoke(ctx, strategist, 'mas_super_list', {})
  if (list.isError) throw new Error(`list after restart: ${list.error}`)
  const followUp = await invoke(ctx, strategist, 'mas_super_message', {
    stage: ids.ladderStage,
    message: 'Strategist message after restart.',
  })
  if (followUp.isError) throw new Error(`message super after restart: ${followUp.error}`)
  await sleep(100)
  await withTimeout(superAgent.whenIdle(), 10000, 'super idle after restart')
  const followUpDelivered = (await readText(ctx, superAgent.id)).includes('Strategist message after restart')
  const advisor = await invoke(ctx, superAgent, 'mas_advisor_message', { message: 'Super report after restart.' })
  if (advisor.isError) throw new Error(`advisor report after restart: ${advisor.error}`)
  await sleep(100)
  await withTimeout(strategist.whenIdle(), 10000, 'strategist idle after restart')
  const advisorReportDelivered = (await readText(ctx, strategist.id)).includes('Super report after restart')
  return {
    strategistPreset: ctx.get('agentPresets').presetForSession(strategist.session),
    superPreset: ctx.get('agentPresets').presetForSession(superAgent.session),
    list: parse(list.value),
    followUpDelivered,
    advisorReportDelivered,
  }
}

function idsPath() {
  return process.env.MAS_TEST_IDS
}

async function run(ctx) {
  const stage = process.env.MAS_TEST_STAGE
  const out = process.env.MAS_TEST_RESULT
  const idsPath = process.env.MAS_TEST_IDS
  let result
  if (stage === 'A') {
    result = await runA(ctx)
    await writeFile(idsPath, JSON.stringify(result.ids, null, 2))
  } else if (stage === 'B') {
    result = { stage, ...(await runB(ctx, JSON.parse(await readFile(idsPath, 'utf8')))) }
  } else if (stage === 'C') {
    result = { stage, ...(await runC(ctx, JSON.parse(await readFile(idsPath, 'utf8')))) }
  } else if (stage === 'D') {
    result = { stage, ...(await runD(ctx, JSON.parse(await readFile(idsPath, 'utf8')))) }
  } else if (stage === 'E') {
    result = { stage, ...(await runE(ctx, JSON.parse(await readFile(idsPath, 'utf8')))) }
  } else if (stage === 'F') {
    result = { stage, ...(await runF(ctx)) }
  } else if (stage === 'G') {
    result = { stage, ...(await runG(ctx)) }
  } else if (stage === 'H') {
    result = { stage, ...(await runH(ctx)) }
  } else {
    throw new Error(`unknown MAS_TEST_STAGE ${stage}`)
  }
  await writeFile(out, JSON.stringify({ stage, ...result }, null, 2))
  console.log(`[dsh-mas-impl-probe] wrote ${out}`)
}

export function apply(ctx) {
  ctx.on('user-questions/request', async (request, next) => {
    const question = request.questions.find(item => item.id.startsWith('mas-super-start:'))
    if (question === undefined || masStartDecision === undefined) return next()
    const intent = question.intent
    const answerLabel = masStartDecision === 'approve' ? intent.approve : intent.reject
    recordStartQuestion(ctx, request, question, answerLabel)
    return { answers: [{ id: question.id, selected: [answerLabel] }] }
  }, { prepend: true })
  const timer = setTimeout(() => {
    run(ctx).catch(async error => {
      const out = process.env.MAS_TEST_RESULT
      if (out) {
        await writeFile(out, JSON.stringify({
          stage: process.env.MAS_TEST_STAGE ?? null,
          fatal: error instanceof Error ? `${error.name}: ${error.message}\n${error.stack ?? ''}` : String(error),
        }, null, 2)).catch(() => {})
      }
      console.error('[dsh-mas-impl-probe] failed', error)
    })
  }, 1500)
  ctx.effect(() => () => clearTimeout(timer))
}
