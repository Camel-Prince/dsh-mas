import { defineTool, ToolContextUnavailableError } from '@deepseek-ai/dsh-tools'

export function requireCaller(exec) {
  if (exec.agent === undefined) {
    throw new ToolContextUnavailableError('a MAS Agent must call this tool')
  }
  return exec.agent
}

export function registerTeamTools(ctx) {
  ctx.tools.register(defineTool({
    name: 'mas_team_list',
    description: 'Show this MAS team and the caller identity. Workers use role names to address teammates with mas_message.',
    parameters: {},
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (_args, exec) => {
      const caller = requireCaller(exec)
      return JSON.stringify(ctx.masTeam.teamList(caller))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_message',
    description: 'Send a concise message to a registered MAS teammate. A worker may address the team super as "super" or another active teammate by role; a super addresses an active worker role. Use a task, PR or file pointer for details; do not repeat full reports.',
    parameters: {
      to: { type: 'string', required: true, description: 'Worker role name, or "super" when the caller is a worker.' },
      message: { type: 'string', required: true, description: 'Nonblank message for the target.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireCaller(exec)
      const result = await ctx.masTeam.sendMessage(caller, {
        to: args.to,
        message: args.message,
      })
      return JSON.stringify(result)
    },
  }))
}
