import { createHash } from 'node:crypto'
import { realpath } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'
import { Service } from '@deepseek-ai/cordis'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'
import { z } from 'zod'

const rolePattern = /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,63}$/u

const roleName = z.string().trim().min(1).max(64).regex(rolePattern)
const stageName = z.string().trim().min(1).max(64).regex(rolePattern)

const workerRecordSchema = z.object({
  role: roleName,
  name: z.string().min(1).optional(),
  sessionId: z.string().min(1),
  superId: z.string().min(1),
  preset: z.string().min(1),
  cwd: z.string().min(1),
  workspaceId: z.string().min(1).optional(),
  contextBoundary: z.string().max(4000).default(''),
  status: z.enum(['active', 'retired']),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  previousSessionId: z.string().min(1).optional(),
  sessionHistory: z.array(z.string().min(1)).default([]),
})

export const masRosterDomain = defineDomain({
  name: 'dsh_mas_roster',
  version: 1,
  tables: { workers: domainTable(workerRecordSchema) },
})

const superRecordSchema = z.object({
  stage: z.string().min(1).max(64),
  name: z.string().min(1),
  sessionId: z.string().min(1),
  strategistId: z.string().min(1),
  workspaceId: z.string().min(1).optional(),
  createdAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(),
  approvedAt: z.number().int().nonnegative().optional(),
  briefSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
})

const superRegistryDomain = defineDomain({
  name: 'dsh_mas_supers',
  version: 1,
  tables: { supers: domainTable(superRecordSchema) },
})

export class MasTeamError extends Error {
  constructor(code, message) {
    super(message)
    this.name = 'MasTeamError'
    this.code = code
  }
}

function teamKey(superId, role) {
  return `${superId}/${role}`
}

function stageKey(strategistId, stage) {
  return `${strategistId}/${stage}`
}

function roleOf(value) {
  const parsed = roleName.safeParse(value)
  if (!parsed.success) {
    throw new MasTeamError(
      'MAS_INVALID_ROLE',
      'role must be 1-64 letters, digits, underscores, dots or hyphens, start with a letter or digit, and not be named "super"',
    )
  }
  if (parsed.data === 'super') {
    throw new MasTeamError('MAS_RESERVED_ROLE', 'the role name "super" is reserved')
  }
  return parsed.data.normalize('NFC')
}

function view(record) {
  return {
    role: record.role,
    name: record.name ?? null,
    session_id: record.sessionId,
    status: record.status,
    preset: record.preset,
    cwd: record.cwd,
    workspace_id: record.workspaceId ?? null,
    context_boundary: record.contextBoundary,
    previous_session_id: record.previousSessionId ?? null,
    session_history: record.sessionHistory,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  }
}

function superView(record) {
  return {
    stage: record.stage,
    name: record.name,
    session_id: record.sessionId,
    strategist_session_id: record.strategistId,
    workspace_id: record.workspaceId ?? null,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
    approved_at: record.approvedAt ?? null,
    brief_sha256: record.briefSha256 ?? null,
  }
}

function stageOf(value) {
  const parsed = stageName.safeParse(value)
  if (!parsed.success) {
    throw new MasTeamError(
      'MAS_INVALID_STAGE',
      'stage must be 1-64 letters, digits, underscores, dots or hyphens, starting with a letter or digit',
    )
  }
  return parsed.data.normalize('NFC')
}

function messageText(value, fieldName) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (text.length === 0) {
    throw new MasTeamError('MAS_EMPTY_MESSAGE', `${fieldName} must contain non-whitespace text`)
  }
  return text
}

function requestedName(value, fallback) {
  const name = typeof value === 'string' ? value.trim() : ''
  return name.length > 0 ? name : fallback
}

function startCommandDetail({ stage, name, prompt }) {
  const fenceFor = text => {
    const longestRun = Math.max(0, ...[...text.matchAll(/`+/g)].map(match => match[0].length))
    return '`'.repeat(Math.max(3, longestRun + 1))
  }
  const args = JSON.stringify({ stage, name }, null, 2)
  const argsFence = fenceFor(args)
  const promptFence = fenceFor(prompt)
  return [
    '**Nothing has been started yet.** Only after you choose "Approve and start" below will a new mas-super Session be created and given the following prompt as its first message.',
    '',
    'Command that will run: `mas_super_start`',
    '',
    `${argsFence}json`,
    args,
    argsFence,
    '',
    'Exact prompt (sent unchanged to the super):',
    '',
    promptFence,
    prompt,
    promptFence,
    '',
    'Changing stage, name, or prompt requires a new approval.',
  ].join('\n')
}

/**
 * Persistent roster and team-message routing for the DSH MAS development mode.
 * The service is host-scoped: its roster survives DSH restarts through the
 * profile storage domain, and its message tools only address registered team
 * members rather than arbitrary Session ids.
 */
export default class MasTeam extends Service {
  static inject = [
    'storageDomain',
    'sessionController',
    'workspaceRegistry',
    'workingDirectory',
    'agentPresets',
    'agents',
    'permissionPresets',
  ]

  constructor(ctx) {
    super(ctx, 'masTeam')
    this.domain = undefined
    this.workers = undefined
    this.superRegistry = undefined
    this.supers = undefined
    this.mutationTail = Promise.resolve()
  }

  async [Service.init]() {
    const domain = await this.ctx.storageDomain.open(masRosterDomain)
    this.domain = domain
    this.workers = domain.table('workers')
    this.ctx.effect(() => () => domain.close(), 'dsh-mas.closeRoster')
    const superRegistry = await this.ctx.storageDomain.open(superRegistryDomain)
    this.superRegistry = superRegistry
    this.supers = superRegistry.table('supers')
    this.ctx.effect(() => () => superRegistry.close(), 'dsh-mas.closeSupers')
  }

  isSuper(agent) {
    // A blank Session can switch preset before its first turn. The header keeps
    // the creation-time preset, while the agentPreset projection records the
    // current composition, so the latter is the authoritative role check.
    return this.ctx.agentPresets.presetForSession(agent.session) === 'mas-super'
  }

  requireSuper(agent) {
    if (!this.isSuper(agent)) {
      throw new MasTeamError('MAS_NOT_SUPER', 'only a mas-super session may manage MAS workers')
    }
  }

  isStrategist(agent) {
    return this.ctx.agentPresets.presetForSession(agent.session) === 'mas-strategist'
  }

  requireStrategist(agent) {
    if (!this.isStrategist(agent)) {
      throw new MasTeamError('MAS_NOT_STRATEGIST', 'only a mas-strategist session may manage MAS supers')
    }
  }

  async serializeMutation(operation) {
    const previous = this.mutationTail
    let release
    this.mutationTail = new Promise(resolve => { release = resolve })
    await previous
    try {
      return await operation()
    } finally {
      release()
    }
  }

  activeWorkerBySession(sessionId) {
    for (const [, record] of this.workers.entries()) {
      if (record.status === 'active' && record.sessionId === sessionId) return record
    }
    return undefined
  }

  recordsForTeam(superId) {
    const records = []
    for (const [, record] of this.workers.entries()) {
      if (record.superId === superId) records.push(record)
    }
    return records.sort((a, b) => a.role.localeCompare(b.role, 'zh-CN'))
  }

  activeWorkerByRole(superId, role) {
    const record = this.workers.get(teamKey(superId, role))
    return record?.status === 'active' ? record : undefined
  }

  superBySession(sessionId) {
    for (const [, record] of this.supers.entries()) {
      if (record.sessionId === sessionId) return record
    }
    return undefined
  }

  supersForStrategist(strategistId) {
    const records = []
    for (const [, record] of this.supers.entries()) {
      if (record.strategistId === strategistId) records.push(record)
    }
    return records.sort((a, b) => a.createdAt - b.createdAt)
  }

  relayMessage(senderId, targetAgent, text) {
    const message = createUserMessage({
      content: [
        { type: 'text', text: `Session ${senderId} sent a message: ` },
        { type: 'text', text },
      ],
      source: { kind: 'agent-message', form: 'relay', senderSessionId: senderId },
    })
    targetAgent.steer(message)
    return message
  }

  workspaceForSession(sessionId) {
    return this.ctx.workspaceRegistry.list()
      .find(workspace => workspace.sessionIds.includes(sessionId))
  }

  teamList(agent) {
    const isSuper = this.isSuper(agent)
    let superId = agent.id
    let role = undefined

    if (!isSuper) {
      const caller = this.activeWorkerBySession(agent.id)
      if (caller === undefined) {
        throw new MasTeamError(
          'MAS_NOT_REGISTERED',
          'this session is not an active registered MAS worker',
        )
      }
      superId = caller.superId
      role = caller.role
    }

    const members = this.recordsForTeam(superId)
      .filter(record => isSuper || record.status === 'active')
      .map(view)

    return {
      you: {
        kind: isSuper ? 'super' : 'worker',
        role: role ?? null,
        session_id: agent.id,
        super_session_id: superId,
      },
      members,
    }
  }

  async createWorker(agent, input) {
    this.requireSuper(agent)
    const role = roleOf(input.role)
    return this.serializeMutation(async () => {
      const key = teamKey(agent.id, role)
      if (this.workers.get(key) !== undefined) {
        throw new MasTeamError(
          'MAS_ROLE_EXISTS',
          `role "${role}" already exists; use mas_worker_replace for a new Session or mas_worker_retire first`,
        )
      }
      const workspace = this.workspaceForSession(agent.id)
      const requestedCwd = typeof input.cwd === 'string' ? input.cwd.trim() : ''
      let cwd = input.cwd?.trim() || this.ctx.workingDirectory.get(agent.session)
      if (typeof cwd !== 'string' || cwd.length === 0) {
        throw new MasTeamError('MAS_INVALID_CWD', 'a working directory is required')
      }
      if (workspace !== undefined) {
        if (requestedCwd.length > 0) {
          const requestedPath = isAbsolute(requestedCwd)
            ? requestedCwd
            : resolve(this.ctx.workingDirectory.get(agent.session), requestedCwd)
          const requested = await realpath(requestedPath).catch(() => requestedPath)
          if (requested !== workspace.path) {
            throw new MasTeamError(
              'MAS_WORKSPACE_MISMATCH',
              `a worker must belong to the super workspace "${workspace.path}"; use a task worktree inside it instead of a different cwd`,
            )
          }
        }
        cwd = workspace.path
      }

      const created = workspace === undefined
        ? await this.ctx.sessionController.create({ cwd, agentPreset: 'mas-worker' })
        : await this.ctx.sessionController.create({ workspaceId: workspace.id, agentPreset: 'mas-worker' })
      const createdAgent = this.ctx.agents.get(created.sessionId)
      if (createdAgent === undefined) {
        throw new MasTeamError('MAS_WORKER_NOT_LIVE', 'the new worker Session is not live')
      }
      this.ctx.permissionPresets.set(createdAgent.session, 'danger-full-access')
      const name = requestedName(input.name, role)
      const renamed = await this.ctx.sessionController.rename({
        sessionId: String(created.sessionId),
        title: name,
      })
      const now = Date.now()
      const record = {
        role,
        name: String(renamed.title),
        sessionId: String(created.sessionId),
        superId: String(agent.id),
        preset: 'mas-worker',
        cwd,
        ...(workspace === undefined ? {} : { workspaceId: workspace.id }),
        contextBoundary: typeof input.contextBoundary === 'string' ? input.contextBoundary.trim() : '',
        status: 'active',
        createdAt: now,
        updatedAt: now,
        sessionHistory: [String(created.sessionId)],
      }
      await this.workers.put(key, record)
      return view(record)
    })
  }

  async confirmSuperStart(agent, input, signal) {
    const questions = this.ctx.get('userQuestions')
    if (questions === undefined) {
      throw new MasTeamError(
        'MAS_START_APPROVAL_UNAVAILABLE',
        'starting a super requires the user\'s approval, but user questions are unavailable; no super was created',
      )
    }
    const approve = 'Approve and start'
    const reject = 'Not now'
    const questionId = `mas-super-start:${input.stage}`
    let answer
    try {
      answer = await questions.ask({
        agent,
        ...(signal === undefined ? {} : { signal }),
        questions: [{
          id: questionId,
          header: 'Start the Super',
          question: `Approve mas_super_start for stage "${input.stage}": create a mas-super Session and send the stage brief?`,
          detail: startCommandDetail(input),
          options: [{ label: approve }, { label: reject }],
          intent: { kind: 'approval', approve, reject },
        }],
      })
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'NO_PROVIDER') {
        throw new MasTeamError(
          'MAS_START_APPROVAL_UNAVAILABLE',
          'starting a super requires the user\'s approval, but no user-question answerer is available; no super was created',
        )
      }
      throw error
    }
    const item = answer.answers.find(entry => entry.id === questionId)
    return item !== undefined
      && item.selected.length === 1
      && item.selected[0] === approve
      && (item.custom === undefined || item.custom.trim().length === 0)
  }

  async startSuper(agent, input, options = {}) {
    this.requireStrategist(agent)
    const stage = stageOf(input.stage)
    const prompt = messageText(input.prompt, 'prompt')
    const name = requestedName(input.name, stage)
    const key = stageKey(agent.id, stage)
    if (this.supers.get(key) !== undefined) {
      throw new MasTeamError(
        'MAS_STAGE_EXISTS',
        `stage "${stage}" already has a super; use mas_super_message to contact it`,
      )
    }
    const approved = await this.confirmSuperStart(agent, { stage, name, prompt }, options.signal)
    if (!approved) {
      return {
        started: false,
        stage,
        reason: 'user_declined',
        message: 'The user did not approve mas_super_start. No super Session was created and no brief was sent. Continue discussing with the user; do not call mas_super_start again unless the user asks to start.',
      }
    }
    const approvedAt = Date.now()
    const briefSha256 = createHash('sha256').update(prompt).digest('hex')
    return this.serializeMutation(async () => {
      if (this.supers.get(key) !== undefined) {
        throw new MasTeamError(
          'MAS_STAGE_EXISTS',
          `stage "${stage}" already has a super; use mas_super_message to contact it`,
        )
      }
      const workspace = this.workspaceForSession(agent.id)
      const cwd = this.ctx.workingDirectory.get(agent.session)
      if (typeof cwd !== 'string' || cwd.length === 0) {
        throw new MasTeamError('MAS_INVALID_CWD', 'the strategist working directory is required')
      }
      const created = workspace === undefined
        ? await this.ctx.sessionController.create({ cwd, agentPreset: 'mas-super' })
        : await this.ctx.sessionController.create({ workspaceId: workspace.id, agentPreset: 'mas-super' })
      const superAgent = this.ctx.agents.get(created.sessionId)
      if (superAgent === undefined) {
        throw new MasTeamError('MAS_SUPER_NOT_LIVE', 'the new super Session is not live')
      }
      if (!this.isSuper(superAgent)) {
        throw new MasTeamError(
          'MAS_SUPER_PRESET_MISMATCH',
          'the new Session did not enter mas-super; the prompt was not sent',
        )
      }
      const renamed = await this.ctx.sessionController.rename({
        sessionId: String(created.sessionId),
        title: name,
      })
      const now = Date.now()
      const record = {
        stage,
        name: String(renamed.title),
        sessionId: String(created.sessionId),
        strategistId: String(agent.id),
        ...(workspace === undefined ? {} : { workspaceId: workspace.id }),
        createdAt: now,
        updatedAt: now,
        approvedAt,
        briefSha256,
      }
      await this.supers.put(key, record)
      const message = this.relayMessage(agent.id, superAgent, prompt)
      return { started: true, ...superView(record), message_id: message.id }
    })
  }

  listSupers(agent) {
    this.requireStrategist(agent)
    return {
      you: { kind: 'strategist', session_id: agent.id },
      supers: this.supersForStrategist(agent.id).map(superView),
    }
  }

  async messageSuper(agent, input) {
    this.requireStrategist(agent)
    const stage = stageOf(input.stage)
    const text = messageText(input.message, 'message')
    return this.serializeMutation(async () => {
      const record = this.supers.get(stageKey(agent.id, stage))
      if (record === undefined) {
        throw new MasTeamError('MAS_SUPER_NOT_FOUND', `no super is registered for stage "${stage}"`)
      }
      if (this.ctx.workspaceRegistry.archivedSessionIds.includes(record.sessionId)) {
        throw new MasTeamError('MAS_TARGET_ARCHIVED', `super session "${record.sessionId}" is archived`)
      }
      const found = await this.ctx.sessionController.resolveAgent(record.sessionId)
      if ('error' in found) throw found.error
      if (!this.isSuper(found.agent)) {
        throw new MasTeamError(
          'MAS_SUPER_PRESET_MISMATCH',
          `super session "${record.sessionId}" is no longer a mas-super`,
        )
      }
      const message = this.relayMessage(agent.id, found.agent, text)
      return { message_id: message.id, stage, super_session_id: record.sessionId }
    })
  }

  async messageAdvisor(agent, input) {
    this.requireSuper(agent)
    const text = messageText(input.message, 'message')
    const record = this.superBySession(agent.id)
    if (record === undefined) {
      throw new MasTeamError(
        'MAS_NO_STRATEGIST',
        'this super was not started by a mas-strategist; there is no advisor to message',
      )
    }
    const found = await this.ctx.sessionController.resolveAgent(record.strategistId)
    if ('error' in found) throw found.error
    if (!this.isStrategist(found.agent)) {
      throw new MasTeamError(
        'MAS_STRATEGIST_INVALID',
        `advisor session "${record.strategistId}" is no longer a mas-strategist`,
      )
    }
    const message = this.relayMessage(agent.id, found.agent, text)
    return { message_id: message.id, to: 'strategist', strategist_session_id: record.strategistId }
  }

  async replaceWorker(agent, input) {
    this.requireSuper(agent)
    const role = roleOf(input.role)
    return this.serializeMutation(async () => {
      const key = teamKey(agent.id, role)
      const current = this.workers.get(key)
      if (current === undefined) {
        throw new MasTeamError('MAS_ROLE_NOT_FOUND', `role "${role}" does not exist`)
      }

      let workspace = this.workspaceForSession(agent.id)
      if (workspace === undefined && current.workspaceId !== undefined) {
        workspace = this.ctx.workspaceRegistry.get(current.workspaceId)
      }
      const created = workspace === undefined
        ? await this.ctx.sessionController.create({ cwd: current.cwd, agentPreset: current.preset })
        : await this.ctx.sessionController.create({ workspaceId: workspace.id, agentPreset: current.preset })
      const createdAgent = this.ctx.agents.get(created.sessionId)
      if (createdAgent === undefined) {
        throw new MasTeamError('MAS_WORKER_NOT_LIVE', 'the replacement worker Session is not live')
      }
      this.ctx.permissionPresets.set(createdAgent.session, 'danger-full-access')
      const name = requestedName(input.name, current.name ?? current.role)
      const renamed = await this.ctx.sessionController.rename({
        sessionId: String(created.sessionId),
        title: name,
      })
      const now = Date.now()
      const next = {
        ...current,
        name: String(renamed.title),
        sessionId: String(created.sessionId),
        status: 'active',
        cwd: workspace?.path ?? current.cwd,
        ...(workspace === undefined ? { workspaceId: undefined } : { workspaceId: workspace.id }),
        updatedAt: now,
        previousSessionId: current.sessionId,
        sessionHistory: [...(current.sessionHistory ?? []), String(created.sessionId)],
      }
      await this.workers.put(key, next)
      return { ...view(next), replaced_session_id: current.sessionId }
    })
  }

  async renameWorker(agent, input) {
    this.requireSuper(agent)
    const role = roleOf(input.role)
    const name = requestedName(input.name, '')
    if (name.length === 0) {
      throw new MasTeamError('MAS_INVALID_NAME', 'name must contain non-whitespace text')
    }
    return this.serializeMutation(async () => {
      const key = teamKey(agent.id, role)
      const current = this.workers.get(key)
      if (current === undefined) {
        throw new MasTeamError('MAS_ROLE_NOT_FOUND', `role "${role}" does not exist`)
      }
      const renamed = await this.ctx.sessionController.rename({
        sessionId: current.sessionId,
        title: name,
      })
      const next = { ...current, name: String(renamed.title), updatedAt: Date.now() }
      await this.workers.put(key, next)
      return view(next)
    })
  }

  async retireWorker(agent, input) {
    this.requireSuper(agent)
    const role = roleOf(input.role)
    return this.serializeMutation(async () => {
      const key = teamKey(agent.id, role)
      const current = this.workers.get(key)
      if (current === undefined) {
        throw new MasTeamError('MAS_ROLE_NOT_FOUND', `role "${role}" does not exist`)
      }
      if (current.status === 'retired') return view(current)
      const next = { ...current, status: 'retired', updatedAt: Date.now() }
      await this.workers.put(key, next)
      return view(next)
    })
  }

  async sendMessage(agent, input) {
    const rawTarget = typeof input.to === 'string' ? input.to.trim() : ''
    const text = typeof input.message === 'string' ? input.message.trim() : ''
    if (rawTarget.length === 0) throw new MasTeamError('MAS_INVALID_TARGET', 'recipient is required')
    if (text.length === 0) throw new MasTeamError('MAS_EMPTY_MESSAGE', 'message must contain non-whitespace text')

    const isSuper = this.isSuper(agent)
    let targetId
    let targetRecord
    let normalizedTarget

    if (isSuper) {
      if (rawTarget === 'super') {
        throw new MasTeamError('MAS_INVALID_TARGET', 'a super cannot send a message to "super"')
      }
      normalizedTarget = roleOf(rawTarget)
      targetRecord = this.activeWorkerByRole(agent.id, normalizedTarget)
      if (targetRecord === undefined) {
        throw new MasTeamError('MAS_ROLE_NOT_FOUND', `no active worker role "${normalizedTarget}" belongs to this super`)
      }
      targetId = targetRecord.sessionId
    } else {
      const caller = this.activeWorkerBySession(agent.id)
      if (caller === undefined) {
        throw new MasTeamError('MAS_NOT_REGISTERED', 'this session is not an active registered MAS worker')
      }
      if (rawTarget === 'super') {
        targetId = caller.superId
        normalizedTarget = 'super'
      } else {
        normalizedTarget = roleOf(rawTarget)
        if (normalizedTarget === caller.role) {
          throw new MasTeamError('MAS_SELF_MESSAGE', 'a worker cannot send a team message to itself')
        }
        targetRecord = this.activeWorkerByRole(caller.superId, normalizedTarget)
        if (targetRecord === undefined) {
          throw new MasTeamError('MAS_ROLE_NOT_FOUND', `no active teammate role "${normalizedTarget}" belongs to this team`)
        }
        targetId = targetRecord.sessionId
      }
    }

    if (String(targetId) === String(agent.id)) {
      throw new MasTeamError('MAS_SELF_MESSAGE', 'a session cannot send a team message to itself')
    }
    if (this.ctx.workspaceRegistry.archivedSessionIds.includes(targetId)) {
      throw new MasTeamError('MAS_TARGET_ARCHIVED', `target session "${targetId}" is archived`)
    }

    const found = await this.ctx.sessionController.resolveAgent(targetId)
    if ('error' in found) throw found.error

    const message = this.relayMessage(agent.id, found.agent, text)

    return {
      message_id: message.id,
      to: normalizedTarget,
      target_session_id: String(targetId),
    }
  }
}
