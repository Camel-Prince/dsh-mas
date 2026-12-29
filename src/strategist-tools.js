import { defineTool } from '@deepseek-ai/dsh-tools'
import { requireCaller } from './team-tools.js'

export const name = 'dsh-mas-strategist-tools'
export const inject = ['tools', 'masTeam']

export function apply(ctx) {
  ctx.tools.register(defineTool({
    name: 'mas_super_start',
    description: 'Propose starting the one top-level super Session for a new MAS stage. First shows the user the exact mas_super_start command and full prompt in an approval question; only after the user explicitly approves does it create the Session with the mas-super preset and send the brief as its first message. Discussion is not authorization: never call this to force a start, and do not call it again after the user declines unless the user later asks to start. Only a mas-strategist may use this. The prompt is sent only after the created Session is verified as mas-super. Use one stable stage per stage Issue; repeated starts of the same stage fail.',
    parameters: {
      stage: { type: 'string', required: true, description: 'Stable short stage identifier, e.g. equal-budget-ladder. At most one registered super per strategist and stage.' },
      prompt: { type: 'string', required: true, description: 'The complete initial brief the user and strategist agreed on. It becomes the first message to the new super.' },
      name: { type: 'string', description: 'Short visible Session title for the super; defaults to the stage identifier.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireCaller(exec)
      const record = await ctx.masTeam.startSuper(caller, {
        stage: args.stage,
        prompt: args.prompt,
        name: args.name,
      }, { signal: exec.signal })
      return JSON.stringify(record)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_super_list',
    description: 'List the supers created by this mas-strategist, with their stage identifiers, Session ids and titles. Use it after context loss or before messaging a stage.',
    parameters: {},
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (_args, exec) => {
      const caller = requireCaller(exec)
      return JSON.stringify(ctx.masTeam.listSupers(caller))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_super_message',
    description: 'Send a concise follow-up or decision to a super created by this strategist. Address it by its stable stage identifier. Only a mas-strategist may use this; it cannot address arbitrary Session ids.',
    parameters: {
      stage: { type: 'string', required: true, description: 'Stage identifier returned by mas_super_start or listed by mas_super_list.' },
      message: { type: 'string', required: true, description: 'Concise message or decision for the super. Put durable task details in GitHub or the stage brief.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireCaller(exec)
      const result = await ctx.masTeam.messageSuper(caller, {
        stage: args.stage,
        message: args.message,
      })
      return JSON.stringify(result)
    },
  }))
}
