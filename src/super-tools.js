import { defineTool } from '@deepseek-ai/dsh-tools'
import { registerTeamTools, requireCaller } from './team-tools.js'

export const name = 'dsh-mas-super-tools'
export const inject = ['tools', 'masTeam']

export function apply(ctx) {
  registerTeamTools(ctx)

  ctx.tools.register(defineTool({
    name: 'mas_worker_create',
    description: 'Create and register a new top-level worker Session with its own context and a short visible Session title. Only a mas-super may use this. When the super is in a DSH workspace, the worker is created in that same workspace (do not pass a different cwd; use task worktrees for isolation). It creates a blank worker; use mas_message to send the first task. A worker Session remains a registered role until replaced or retired.',
    parameters: {
      role: { type: 'string', required: true, description: 'Stable role name, e.g. task-detail-ui or method-integration. "super" is reserved.' },
      name: { type: 'string', description: 'Short visible Session title describing this worker responsibility, e.g. "Implement · README architecture sync" or "Review · README architecture sync". Defaults to the role name.' },
      context_boundary: { type: 'string', description: 'Why this worker should accumulate long-lived context: the responsibility and interfaces it will own.' },
      cwd: { type: 'string', description: 'Only needed when the super is not in a DSH workspace. If the super has a workspace, the worker joins it and this value must be omitted or match that workspace directory.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireCaller(exec)
      const record = await ctx.masTeam.createWorker(caller, {
        role: args.role,
        name: args.name,
        contextBoundary: args.context_boundary,
        cwd: args.cwd,
      })
      return JSON.stringify(record)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_advisor_message',
    description: 'Send a concise report, blocker, decision request or acceptance result to the mas-strategist that started this super. Use this instead of asking the user directly. Only a super started by a strategist has an advisor.',
    parameters: {
      message: { type: 'string', required: true, description: 'Concise report or decision request for your strategist. Put detailed evidence in GitHub or the stage record.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireCaller(exec)
      const result = await ctx.masTeam.messageAdvisor(caller, { message: args.message })
      return JSON.stringify(result)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_worker_replace',
    description: 'Create a fresh top-level Session for an existing registered role and make it the current worker, preserving its short Session title unless a new name is supplied. The earlier Session is no longer the registered role; transfer role context and active tasks explicitly. Only a mas-super may use this.',
    parameters: {
      role: { type: 'string', required: true, description: 'Existing worker role name.' },
      name: { type: 'string', description: 'Optional new short visible title for the replacement Session; defaults to the current title or role name.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireCaller(exec)
      const record = await ctx.masTeam.replaceWorker(caller, { role: args.role, name: args.name })
      return JSON.stringify(record)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_worker_retire',
    description: 'Mark a registered worker role as retired without deleting its Session history. A retired role cannot exchange team messages and is not reused by mas_worker_create. Only a mas-super may use this.',
    parameters: {
      role: { type: 'string', required: true, description: 'Worker role name to retire.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireCaller(exec)
      const record = await ctx.masTeam.retireWorker(caller, { role: args.role })
      return JSON.stringify(record)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_worker_rename',
    description: 'Set the short visible Session title for a registered worker role without changing the role, Session, context or permission. Use mas_worker_rename rather than relying on the chat UI so the roster and DSH title stay aligned. Only a mas-super may use this.',
    parameters: {
      role: { type: 'string', required: true, description: 'Worker role name to rename.' },
      name: { type: 'string', required: true, description: 'New short visible Session title, e.g. "Implement · README architecture sync" or "Review · README architecture sync".' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireCaller(exec)
      const record = await ctx.masTeam.renameWorker(caller, { role: args.role, name: args.name })
      return JSON.stringify(record)
    },
  }))
}
