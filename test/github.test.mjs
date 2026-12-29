import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  closeIssue,
  commentOnThread,
  createIssue,
  mergePullRequest,
  readIssue,
  readPullRequest,
} from '../src/github.js'

let temporaryRoot
let previousPath
let logPath

before(async () => {
  temporaryRoot = await mkdtemp(path.join(tmpdir(), 'dsh-mas-gh-test-'))
  logPath = path.join(temporaryRoot, 'gh-args.log')
  const bin = path.join(temporaryRoot, 'bin')
  const fake = path.join(bin, 'gh')
  await mkdir(bin)
  await writeFile(fake, [
    '#!/usr/bin/env node',
    "import { appendFileSync } from 'node:fs'",
    'const args = process.argv.slice(2)',
    "appendFileSync(process.env.FAKE_GH_LOG, JSON.stringify(args) + '\\n')",
    "if (args[0] === 'issue' && args[1] === 'view') {",
    "  process.stdout.write(JSON.stringify({ number: 12, title: 'Fixture issue', state: 'OPEN', url: 'https://example.invalid/12', author: { login: 'alice' }, labels: [{ name: 'task' }], assignees: [{ login: 'bob' }], body: 'Issue body', comments: [{ author: { login: 'alice' }, createdAt: 'now', url: 'u', body: 'A sufficiently useful comment body.' }] }))",
    "} else if (args[0] === 'pr' && args[1] === 'view') {",
    "  process.stdout.write(JSON.stringify({ number: 13, title: 'Fixture PR', state: 'OPEN', isDraft: false, url: 'https://example.invalid/13', author: { login: 'alice' }, headRefName: 'task', headRefOid: 'a'.repeat(40), baseRefName: 'main', mergeStateStatus: 'CLEAN', reviewDecision: 'APPROVED', labels: [], body: 'PR body', comments: [], reviews: [{ author: { login: 'bob' }, state: 'APPROVED', body: 'Looks good.', commit: { oid: 'a'.repeat(40) } }], statusCheckRollup: [{ name: 'test', status: 'COMPLETED', conclusion: 'SUCCESS' }] }))",
    "} else if (args[0] === 'issue' && args[1] === 'create') {",
    "  process.stdout.write('https://example.invalid/issues/99')",
    "} else if (args[1] === 'comment') {",
    "  process.stdout.write('comment-url')",
    "} else if (args[0] === 'issue' && args[1] === 'close') {",
    "  process.stdout.write('closed')",
    "} else if (args[0] === 'pr' && args[1] === 'merge') {",
    "  process.stdout.write('merged')",
    '} else {',
    "  process.stderr.write('unexpected gh invocation')",
    '  process.exit(2)',
    '}',
    '',
  ].join('\n'))
  await chmod(fake, 0o755)
  previousPath = process.env.PATH
  process.env.PATH = `${bin}${path.delimiter}${previousPath}`
  process.env.FAKE_GH_LOG = logPath
})

after(async () => {
  process.env.PATH = previousPath
  delete process.env.FAKE_GH_LOG
  await rm(temporaryRoot, { recursive: true, force: true })
})

async function logged() {
  const text = await readFile(logPath, 'utf8')
  return text.trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
}

test('reads and normalizes Issue and PR evidence through gh JSON', async () => {
  const issue = await readIssue(temporaryRoot, 12)
  assert.equal(issue.title, 'Fixture issue')
  assert.equal(issue.author, 'alice')
  assert.equal(issue.labels[0], 'task')
  assert.equal(issue.assignees[0], 'bob')
  assert.equal(issue.comments[0].author, 'alice')

  const pr = await readPullRequest(temporaryRoot, 13)
  assert.equal(pr.headRefOid, 'a'.repeat(40))
  assert.equal(pr.reviews[0].author, 'bob')
  assert.equal(pr.checks[0].name, 'test')
  assert.equal(pr.checks[0].conclusion, 'SUCCESS')
})

test('creates and comments on GitHub records by argv, not a shell', async () => {
  assert.match(await createIssue(temporaryRoot, {
    title: 'New task',
    body: 'Acceptance details',
    labels: 'task, docs',
  }), /issues\/99/)
  assert.equal(await commentOnThread(temporaryRoot, 'pr', 13, 'claim confirmed'), 'comment-url')
  assert.equal(await closeIssue(temporaryRoot, 12), 'closed')

  const calls = await logged()
  assert.ok(calls.some(args => args.join(' ').includes('issue create --title New task --body Acceptance details --label task --label docs')))
  assert.ok(calls.some(args => args.join(' ') === 'pr comment 13 --body claim confirmed'))
  assert.ok(calls.some(args => args.join(' ') === 'issue close 12'))
})

test('merges only with an explicit full head SHA and chosen method', async () => {
  const sha = 'b'.repeat(40)
  assert.equal(await mergePullRequest(temporaryRoot, {
    number: 13,
    method: 'squash',
    headSha: sha,
  }), 'merged')
  const calls = await logged()
  assert.ok(calls.at(-1).join(' ') === `pr merge 13 --squash --match-head-commit ${sha}`)

  await assert.rejects(
    () => mergePullRequest(temporaryRoot, { number: 13, method: 'squash', headSha: 'not-a-sha' }),
    /full 40-character commit SHA/,
  )
  assert.equal((await logged()).length, calls.length)
})
