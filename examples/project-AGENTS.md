<!--
Copy this section into your project's AGENTS.md. Replace the placeholders and
add the project's real test/lint commands. It summarizes the rules; the stage
Issue can pin a more specific protocol version and authorization.
-->

## Multi-agent development with dsh-mas (MAS v1.1)

This repository uses the [MAS collaboration protocol v1.1](https://github.com/Camel-Prince/dsh-mas/blob/main/docs/PROTOCOL.md) with the `dsh-mas` plugin for DeepSeek Harness. The user talks only with the Strategist (军师). The user and Strategist agree on a stage brief; after the user approves the complete `mas_super_start` command, the Strategist starts one Super for the stage.

- The **Super** owns coordination for the stage: split or accept ready tasks, write the stage and task Issues, confirm exactly one owner for each task, create or retire Workers, arrange independent review, verify evidence, and merge only under the protocol. The Super does not implement source code.
- A **Worker** owns a confirmed task, implements it on a dedicated branch and worktree from a verified baseline, runs the relevant checks, opens a PR, and reports a short pointer to the Super. A Worker does not ask the user directly; decisions that need the user go through the Super and Strategist.
- A **Helper** is an internal subagent, not a team member. It cannot claim tasks, own formal review, or speak for the team.
- Claims are intent, not ownership. Do not write to a task until the Super records the unique owner confirmation on the original Issue. If ownership changes, the former owner stops and the new owner continues from saved commits without overwriting the old worktree.
- Formal review is by a different session that did not implement the change. The review records the exact reviewed head SHA and a pass or block conclusion with reasons. Do not merge while substantive blockers remain.
- The Super merges at the reviewed full SHA. Merge does not equal user acceptance; report delivery evidence through `mas_advisor_message`, and close the task or stage only for the scope the user accepted.
- Keep GitHub authoritative. Put scope, acceptance, ownership, blockers, and handoffs in the Issue; put implementation, reproducible checks, evidence, and open risks in the PR; put the reviewed SHA and conclusion in the review. Messages should be short pointers, not repeated reports.
- Do not poll to appear active, send heartbeats, or treat chat-only agreement as a scope change. A new GitHub event does not wake a sleeping DSH Session; wake the relevant role explicitly when needed.
- Workers created by `mas_worker_create` / `mas_worker_replace` default to DSH's `danger-full-access` permission preset. Use this protocol only in trusted repositories and within the user's explicit authorization. The host `gh` login is the GitHub identity; a shared account is not per-session identity. Do not store credentials in the repository.

### Project checks

- Install: `<project install command>`
- Fast checks: `<project fast test/lint command>`
- Full checks: `<project full test command>`
- Delivery evidence: `<where logs/artifacts should be linked from the PR>`

### Stage setup

The Strategist and user write the brief with the [stage brief template](https://github.com/Camel-Prince/dsh-mas/blob/main/docs/templates/stage-brief.md). The stage Issue must record the protocol version, authorization scope, stage acceptance, and repository. Task, delivery, and review records use the [task delivery template](https://github.com/Camel-Prince/dsh-mas/blob/main/docs/templates/task-delivery.md). Long-lived roles keep a [role charter](https://github.com/Camel-Prince/dsh-mas/blob/main/docs/templates/role-charter.md).
