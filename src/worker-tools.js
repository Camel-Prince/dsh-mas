import { registerTeamTools } from './team-tools.js'

export const name = 'dsh-mas-worker-tools'
export const inject = ['tools', 'masTeam']

export function apply(ctx) {
  registerTeamTools(ctx)
}
