import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)
const TEXT_LIMIT = 12_000
const COMMENT_LIMIT = 10

function clip(value, limit = TEXT_LIMIT) {
  if (typeof value !== 'string') return value
  if (value.length <= limit) return value
  return `${value.slice(0, limit)}\n\n[truncated ${value.length - limit} characters]`
}

async function gh(cwd, args) {
  try {
    const { stdout } = await execFileAsync('gh', args, {
      cwd,
      encoding: 'utf8',
      timeout: 30_000,
      maxBuffer: 8 * 1024 * 1024,
      env: { ...process.env, GH_PROMPT_DISABLED: '1' },
    })
    return stdout.trim()
  } catch (error) {
    const detail = typeof error?.stderr === 'string' && error.stderr.trim().length > 0
      ? error.stderr.trim()
      : String(error?.message ?? error)
    throw new Error(`GitHub CLI failed: ${clip(detail, 2000)}`)
  }
}

function requireNumber(value) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error('number must be a positive integer')
  }
  return String(value)
}

function authorName(author) {
  return typeof author === 'string' ? author : (author?.login ?? null)
}

function clipComments(comments) {
  if (!Array.isArray(comments)) return comments
  return comments.slice(-COMMENT_LIMIT).map(comment => ({
    author: authorName(comment.author),
    createdAt: comment.createdAt,
    url: comment.url,
    body: clip(comment.body, 2000),
  }))
}

function trimIssue(issue) {
  return {
    number: issue.number,
    title: issue.title,
    state: issue.state,
    url: issue.url,
    author: authorName(issue.author),
    assignees: Array.isArray(issue.assignees)
      ? issue.assignees.map(assignee => authorName(assignee) ?? assignee)
      : issue.assignees,
    labels: Array.isArray(issue.labels)
      ? issue.labels.map(label => label.name ?? label)
      : issue.labels,
    body: clip(issue.body),
    comments: clipComments(issue.comments),
  }
}

function trimPullRequest(pr) {
  return {
    number: pr.number,
    title: pr.title,
    state: pr.state,
    isDraft: pr.isDraft,
    url: pr.url,
    author: authorName(pr.author),
    headRefName: pr.headRefName,
    headRefOid: pr.headRefOid,
    baseRefName: pr.baseRefName,
    mergeStateStatus: pr.mergeStateStatus,
    reviewDecision: pr.reviewDecision,
    labels: Array.isArray(pr.labels)
      ? pr.labels.map(label => label.name ?? label)
      : pr.labels,
    body: clip(pr.body),
    comments: clipComments(pr.comments),
    reviews: Array.isArray(pr.reviews)
      ? pr.reviews.slice(-COMMENT_LIMIT).map(review => ({
          author: authorName(review.author),
          state: review.state,
          submittedAt: review.submittedAt,
          commit: review.commit?.oid ?? review.commit ?? null,
          body: clip(review.body, 3000),
        }))
      : pr.reviews,
    checks: Array.isArray(pr.statusCheckRollup)
      ? pr.statusCheckRollup.slice(0, 50).map(check => ({
          name: check.name ?? check.context ?? check.title ?? null,
          type: check.__typename ?? check.type ?? null,
          status: check.status ?? null,
          conclusion: check.conclusion ?? null,
          workflow: check.workflowName ?? null,
          detailsUrl: check.detailsUrl ?? check.targetUrl ?? null,
        }))
      : pr.statusCheckRollup,
  }
}

export async function readIssue(cwd, number) {
  const output = await gh(cwd, [
    'issue', 'view', requireNumber(number), '--json',
    'number,title,state,body,author,labels,assignees,comments,url',
  ])
  return trimIssue(JSON.parse(output))
}

export async function readPullRequest(cwd, number) {
  const output = await gh(cwd, [
    'pr', 'view', requireNumber(number), '--json',
    'number,title,state,isDraft,author,labels,body,headRefName,headRefOid,baseRefName,mergeStateStatus,reviewDecision,reviews,comments,statusCheckRollup,url',
  ])
  return trimPullRequest(JSON.parse(output))
}

export async function createIssue(cwd, { title, body, labels }) {
  const args = ['issue', 'create', '--title', title, '--body', body ?? '']
  if (typeof labels === 'string') {
    for (const label of labels.split(',').map(item => item.trim()).filter(Boolean)) {
      args.push('--label', label)
    }
  }
  return gh(cwd, args)
}

export async function commentOnThread(cwd, kind, number, body) {
  if (kind !== 'issue' && kind !== 'pr') throw new Error('kind must be issue or pr')
  return gh(cwd, [kind === 'issue' ? 'issue' : 'pr', 'comment', requireNumber(number), '--body', body])
}

export async function closeIssue(cwd, number) {
  return gh(cwd, ['issue', 'close', requireNumber(number)])
}

export async function mergePullRequest(cwd, { number, method, headSha }) {
  if (method !== 'merge' && method !== 'squash' && method !== 'rebase') {
    throw new Error('method must be merge, squash or rebase')
  }
  if (typeof headSha !== 'string' || !/^[0-9a-f]{40}$/i.test(headSha)) {
    throw new Error('head_sha must be the full 40-character commit SHA')
  }
  return gh(cwd, [
    'pr', 'merge', requireNumber(number),
    `--${method}`,
    '--match-head-commit', headSha,
  ])
}
