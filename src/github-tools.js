import { defineTool } from '@deepseek-ai/dsh-tools'
import { requireCaller } from './team-tools.js'
import {
  closeIssue,
  commentOnThread,
  createIssue,
  mergePullRequest,
  readIssue,
  readPullRequest,
} from './github.js'

export const name = 'dsh-mas-github-tools'
export const inject = ['tools', 'workingDirectory', 'masTeam']

function cwdOf(ctx, agent) {
  return ctx.workingDirectory.get(agent.session)
}

function requireSuperCaller(ctx, exec) {
  const caller = requireCaller(exec)
  ctx.masTeam.requireSuper(caller)
  return caller
}

export function apply(ctx) {
  ctx.tools.register(defineTool({
    name: 'mas_github_read',
    description: 'Read an Issue or pull request (latest state, body, labels, recent comments and, for a PR, head SHA, reviews and checks) from the current repository through the host GitHub CLI login. This is read-only.',
    parameters: {
      kind: { type: 'string', required: true, description: 'issue or pr.' },
      number: { type: 'number', required: true, description: 'Issue or PR number.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireSuperCaller(ctx, exec)
      const cwd = cwdOf(ctx, caller)
      if (args.kind === 'issue') return JSON.stringify(await readIssue(cwd, args.number))
      if (args.kind === 'pr') return JSON.stringify(await readPullRequest(cwd, args.number))
      throw new Error('kind must be issue or pr')
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_github_create_issue',
    description: 'Create an Issue in the current repository. Use it for a new task or a proposed decomposition requested by the super role, with scope, acceptance and links in the body.',
    parameters: {
      title: { type: 'string', required: true, description: 'Issue title.' },
      body: { type: 'string', required: true, description: 'Issue body with objective, scope, dependencies and acceptance.' },
      labels: { type: 'string', description: 'Optional comma-separated label names.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireSuperCaller(ctx, exec)
      return createIssue(cwdOf(ctx, caller), args)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_github_comment',
    description: 'Add a comment to an Issue or pull request in the current repository. Use it for claim confirmation, assignment, and decisions that must remain visible in GitHub.',
    parameters: {
      kind: { type: 'string', required: true, description: 'issue or pr.' },
      number: { type: 'number', required: true, description: 'Issue or PR number.' },
      body: { type: 'string', required: true, description: 'Comment body.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireSuperCaller(ctx, exec)
      return commentOnThread(cwdOf(ctx, caller), args.kind, args.number, args.body)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_github_close_issue',
    description: 'Close an Issue in the current repository after its agreed work or stage review is complete. Preserve any remaining work in an explicit follow-up first.',
    parameters: {
      number: { type: 'number', required: true, description: 'Issue number.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireSuperCaller(ctx, exec)
      return closeIssue(cwdOf(ctx, caller), args.number)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mas_github_merge_pr',
    description: 'Merge an open pull request in the current repository at the exact reviewed head SHA. Only a mas-super should use this after checking reviews and checks. Uses the merge, squash or rebase method selected by the repository policy.',
    parameters: {
      number: { type: 'number', required: true, description: 'Pull request number.' },
      head_sha: { type: 'string', required: true, description: 'Full 40-character reviewed head SHA; the merge fails if the PR head differs.' },
      method: { type: 'string', required: true, description: 'merge, squash or rebase.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    execute: async (args, exec) => {
      const caller = requireSuperCaller(ctx, exec)
      return mergePullRequest(cwdOf(ctx, caller), {
        number: args.number,
        method: args.method,
        headSha: args.head_sha,
      })
    },
  }))
}
