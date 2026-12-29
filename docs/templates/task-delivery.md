# Task Issue and delivery template

> Draft template. Keep one authoritative body on the Issue and one on the PR. Messages, reports, and the stage index link to them instead of copying tests, risks, and evidence in full.

## 1. Task Issue

### Goal and reason

Why this task needs to exist and what someone can do after it is complete.

### Scope and non-goals

- Owns:
- Explicitly out of scope:
- Work area allowed to change:

### Dependencies and links

- Stage:
- Parent, prerequisite tasks, and interface agreements:
- Useful entry points when needed: links to directories, functions, documents, or earlier evidence, not full copies.

### Acceptance criteria

State results that can be checked. Separate automated checks, independent review, and user acceptance.

- [ ] Criteria checkable automatically or manually:
- [ ] Scope of independent review required:

### Context assessment

For the Super to decide how to work and hand off; the implementer need not restate this:

- Is this work likely to recur over the long term?
- Which understanding must persist across tasks, and which can be rebuilt from records?
- Does it suit a long-lived role, a task-scoped session, or an internal Helper?

### Unique owner record

The Super's latest valid confirmation or reassignment on this original Issue decides. A claim alone does not make the owner.

- Latest confirmation: `unconfirmed`
- Reassignment, withdrawal, or handoff:

### Blockers and completion

Record only matters that still affect others or need a decision. Keep ordinary implementation details in the PR. On completion, include the PR link and full head SHA.

## 2. PR delivery

> Write `Closes #<task>` when the merge completes the task; use `Refs #<task>` for an intermediate delivery. Refer to the stage Issue as `Refs #<stage>`.

### Implementation note

What problem changed, what approach was taken, and why. Do not repeat the Issue's goal and acceptance text.

### Checks and evidence

Give reproducible checks for the latest commit. State the command or input, scope, and result; keep long outputs in a traceable location and link them here. Valid evidence may be reused for the same commit, environment, and scope.

- Commit:
- Check:
  - Command or input:
  - Scope:
  - Result:
  - Evidence entry point:

### Unconfirmed risks or open questions

List only matters that still exist for this delivery and their basis. Omit this if there are none; do not write a generic “risks are under control”.

### Review request

State the specific question the reviewer should decide and the full head SHA to review. Do not repeat test results or the full implementation here.

## 3. Independent review record

> The reviewer must be another session that did not implement the PR. This comment is the review body; other locations link to it.

### Independent review

- Full reviewed head SHA:
- Participated in this PR's implementation: no
- Conclusion: pass / block
- Blockers and basis:
- Non-blocking suggestions that can become separate tasks:

## 4. Message from a Worker to the Super or a teammate

By default send only the shortest pointer that triggers action, for example:

> Task `<task-issue>` is implemented in PR `<pull-request>` at head `<full SHA>`. Please arrange review.

Leave implementation, checks, risks, and evidence in the task and PR. Add one or two sentences only when there is something the Super must decide or handle now. Do not send another full receipt or a greeting-style acknowledgement.

When asking a teammate about an interface, dependency, or verification question, likewise give only the concrete task, file, PR, or commit entry point. Results that affect the owner, scope, interface agreement, or acceptance criteria belong in the corresponding Issue/PR, not only in private chat.
