# MAS collaboration protocol v1.1

> **Status:** current protocol, version 1.1.
>
> **Scope:** software development with DeepSeek Harness when work benefits from multiple sessions, persistent role context, and evidence that spans tasks and stages. Presets, tools, and installation are described by the [dsh-mas README](../README.md) and [reference](REFERENCE.md); this document states the rules those tools support.
>
> Version 1.1 adds the **Strategist (军师)** as the user's single entry point. The Strategist agrees on a stage brief with the user and creates one `mas-super` Session through an approval-gated tool. Only after the user sees the complete command and explicitly approves it is the Super created and the brief sent. A stage that started under an earlier version keeps its recorded rules; it is not silently switched.

## 1. Purpose and invariants

This protocol lets the user work through one Strategist, who then delegates each stage to one Super. The Super organizes several long-lived Workers collaborating through GitHub while avoiding repeated reading, retelling, and confirmation that waste context.

These constraints do not disappear in the name of autonomy:

- The user talks only with the Strategist. The Strategist conveys the user's stage goal, authorization, and acceptance criteria to the stage's single Super, and relays the Super's reports and open questions back to the user.
- GitHub holds verifiable records of tasks, claims, implementation, review, and acceptance. Chat history is not the only public audit record.
- At most one confirmed owner exists for a task at any time. The implementer and the formal reviewer cannot be the implementation session.
- Tasks use a dedicated branch and work area, start from a verified baseline, and do not overwrite unrelated unfinished work.
- The user retains the stage goal, scope authorization, matters reserved for personal decision, and final acceptance. The Strategist, Super, and Workers exercise autonomy within authorized bounds.
- Saving context or tokens never justifies skipping necessary tests, independent review, evidence, or user authorization.

The protocol defines responsibilities and collaboration boundaries, not how to implement any particular task.

## 2. Execution units, responsibilities, and authority

### 2.1 User

The user states the stage goal and acceptance method and decides stage direction, authorization bounds, and matters reserved for personal decision. The user talks only with the Strategist. The Strategist helps turn the discussion into a stage brief. Once the brief reaches the Super, how to split tasks, who owns them, when to open long-lived sessions, how many Workers to use, and how to arrange review and merge are decisions for that stage's Super under this protocol, not repeated requests to the user or Strategist.

### 2.2 Strategist (军师)

The Strategist is the user's only MAS conversation entry point. It is not a stage's Super and not a team member. The Strategist:

- discusses goals, scope, acceptance, resource limits, and authorization boundaries with the user and forms a complete brief for one stage;
- uses the controlled `mas_super_start` tool to create a normal top-level `mas-super` Session in the same workspace and send the agreed brief. Before creating or sending, it must show the user the complete command (`stage`, `name`, and the full `prompt`) and obtain an explicit approval through the confirmation question. Discussion, silence, or the Strategist's own judgement is not approval; after a decline it continues the discussion instead of retrying on its own. The creation tool sets and verifies the preset, so the user never selects Super mode manually;
- follows the Supers it created with `mas_super_list` and `mas_super_message`; receives reports, blockers, and questions that need a user decision from `mas_advisor_message`, and faithfully conveys them;
- relays the user's decisions about scope, resources, or acceptance to the relevant Super. It never presents its own guess or silence as user authorization.

The Strategist does not directly create or manage Workers, implement code, conduct formal review, or merge. It may use internal Helpers for retrieval, organization, and thinking; Helpers do not thereby become team members or user entry points. The Strategist starts one Super per stage. It may manage Supers for multiple stages but never becomes a Super for any of them.

The brief should state goals, basis, scope, deliverables and acceptance, authorization and resources, and matters still needing a user decision. It may use the [stage brief template](templates/stage-brief.md). Sending the brief starts the stage; it does not grant new user authority, and it does not replace the Super's creation of the stage Issue and task records.

### 2.3 Super

There is only one Super for a stage at a time. The Strategist creates it through the controlled entry point and sends the stage brief. The Super:

- confirms the stage goal, acceptance method, repository, protocol version, and authorization boundaries with the Strategist;
- decides whether long-lived roles, task-scoped sessions, or internal Helpers are needed, and autonomously organizes when to create, replace, or retire long-lived sessions;
- decomposes or accepts ready tasks proposed by others, assigns the first owner for a new large need, handles claims and confirms one owner, and tells other claimants the outcome;
- arranges or confirms independent review, verifies evidence, handles blockers, parallel conflicts, and handoffs, and merges under the rules;
- maintains the stage entry point, decision record, and progress notes, reports actual status and risks to the Strategist for relay to the user;
- summarizes verifiable usage and evaluates at stage boundaries whether the organization is still worth maintaining.

The Super's initial role is coordination, organization, merging, and acceptance — not source implementation or development testing. It can read Issues, PRs, test evidence, and review conclusions and perform allowed merges, confirmations, and record-keeping. Those duties do not require source-write or general development-execution tools. It may use internal Helpers for retrieval or organization; a Helper does not thereby become a team member.

### 2.4 Long-lived Worker

A long-lived Worker is a normal top-level DSH Session with a stable responsibility and independent context. Across multiple tasks or stages it owns a coherent area, such as one task-detail page or the common integration layer for several methods.

A Worker may decide whether to claim a ready task, how to implement and verify it, which internal Helpers to use, whom to contact within the registered team, and when to report at necessary milestones. Long-lived responsibility does not mean permanent exclusive ownership of a file or worktree; each task still follows its unique owner and task scope.

### 2.5 Task-scoped Worker

A task-scoped top-level Session may handle a relatively complete piece of work that is independently acceptable but not expected to recur. It follows the same claim, delivery, and review rules as any Worker. After the task it keeps no role identity unless the Super explicitly converts it to a long-lived role.

### 2.6 Helper

A Worker, Super, or Strategist may create native subagents as Helpers within its current work for retrieval, batch checks, localized implementation, or an independent small analysis. A Helper is an execution aid, not a team role:

- it is not entered into the long-lived role or team-member roster;
- it does not claim stage tasks or claim to be the unique owner of a task;
- it is not the subject of user acceptance or independent review;
- the session that created it verifies and delivers its result.

The creator decides whether a Helper is disposable or reused within its own work. If work needs responsibility and memory across tasks or stages, the Super decides whether to establish a formal role; repeatedly extending a Helper is not a substitute for that organizational decision.

Only the Super formally creates, registers, replaces, and retires team roles. A Worker may propose a role but cannot create a long-lived Worker parallel to the Super.

### 2.7 Tool surface and communication

Tools are assigned according to the capabilities needed for the responsibility, not uniformly narrowed or widened by rank. Missing a useful development or communication tool is not evidence of role independence.

In this implementation the Super uses a coordination-centered surface: creating and managing Workers, confirming owners, messaging Workers, reading project evidence, and performing allowed merges and stage records. It does not receive source editing or general development-execution tools by default. It must still be able to read Issues, PRs, diffs, check results, and independent review conclusions to verify and accept work.

The Strategist uses its own user-entry surface: reading project material, discussing with the user, creating a Super and sending a brief, and messaging that Super. `mas_super_start` must show the complete startup command and obtain explicit user approval before creating the Super and sending the brief. The Strategist cannot manage Workers or implement source code, and cannot bypass the Super to confirm ownership, review, or merge.

Workers retain the ordinary development capabilities needed for their work: file reading/writing and search, terminals, tests, version control, GitHub collaboration, research and retrieval when needed, native Helpers, and task-worktree operations. They can communicate directly with the Super and relevant registered Workers on the same team about interfaces, dependencies, verification, or review. Not every technical conversation has to go through the Super. Task ownership, scope, stage decisions, merging, and user decisions still follow the confirmation channels in this protocol. Peer communication cannot bypass the unique owner, and a decision reached in only two sessions is not an approved change.

Only the Super's organizational duties include formal role registration and lifecycle. Workers may use Helpers for local work and propose new roles or tasks, but do not create formal team roles themselves. If experience shows that a Worker must initiate an organizational action, the protocol must separately define that authorization and record it rather than pre-emptively stripping the Worker's other development capabilities.

More tools add fixed prompt cost and more behavioral choices. Workers start with the project's ordinary development tools and add capability as a task needs it rather than always carrying unrelated management tools; the Super similarly needs coordination and evidence tools. Optimize for fitness to responsibility, not for giving every role everything or cutting necessary tools just to make roles look different.

## 3. Deciding whether to establish a long-lived role

A long-lived role pays off when future work no longer needs to rebuild the same domain understanding. It costs growing, stale, or miscommunicated context that must be maintained. The Super judges by content and time boundaries, not mechanically by task size.

**Content boundaries define responsibility.** A role should cover a set of long-lived shared decisions, interfaces, and constraints. Split by stable responsibility and interface, not file count or one change's size. If responsibilities constantly rewrite the same contract, or a decision always requires both sides to know it, they may belong in one context. If the boundary is clear and collaboration can happen through explicit interfaces, split them.

**Time boundaries define how long the role exists.** If the same responsibility is expected to recur across tasks or stages and past experience, failures, and interface agreements will continue to affect decisions, a long-lived role fits. Work that happens once, or whose understanding can be fully rebuilt from the Issue, code, and docs each time, is usually better served by a task-scoped session or Helper.

The Super may see long-lived context as valuable when: the same subsystem will change repeatedly; tradeoffs and failure boundaries must be remembered across tasks; a stable maintainer exists; or shared context reduces rereading, interface drift, and handoff costs. Long-lived context also accumulates stale understanding, so a Worker must check differences against the current version when returning to work and must not treat old chat as current fact.

A long-lived role is not a lifetime appointment. The Super reviews whether it is still worth keeping at stage boundaries or after a major responsibility change; Workers may propose splitting, merging, retiring, or handing off. In-flight tasks and handoffs are handled before retirement, preserving role notes, key decisions, and replacement relationships. Replacing a role's Session does not erase prior responsibility or evidence.

The number of active Workers is not fixed. Several long-lived roles may remain; an idle session makes no model call. The Super wakes only the current necessary ready work and parallel arrangements with net benefit.

## 4. Task splitting, first assignment, and autonomous claiming

1. **The Super starts a new large need.** The Super creates task Issues or a stage entry point with goals, scope, dependencies, and acceptance, and assigns the unique owner for the first established work when starting it. The initial owner opens the problem; it does not inherit all later subtasks.
2. **Large needs may be decomposed further by the Super or Workers.** Any Worker may identify and propose an independently deliverable task, stating its relation to parent tasks, the stage, and dependencies. Before a task becomes ready, check for duplication, whether it belongs to this stage, and whether dependencies are satisfied.
3. **Workers autonomously claim subsequent ready tasks by default.** A claim explicitly states intent to take the task and the claiming Worker's identity. Until the Super makes the unique confirmation on the original task, the claimant does not own it and does not begin writing.
4. **The Super makes the unique confirmation.** Confirmation may verify scope, dependencies, and readiness without adding another routine permission step. If several claim, the Super decides the owner and informs the others. The Super may still assign directly when work urgently needs stability, a suitable owner is clear, or nobody claims; direct assignment is not limited to the first task.
5. **Claims are per task.** A long-lived role's responsibility does not automatically pre-empt all tasks in its area. How much a Worker takes on at once is decided by the Worker and Super from in-flight load, dependencies, and time limits. A Worker cannot hold a task indefinitely without making progress.
6. **Finishing one task does not automatically grant the next.** After delivery, a Worker may inspect ready tasks and express interest, including in the same completion message. The Super still confirms the next assignment. A Worker may also inspect PRs awaiting review and volunteer; only a session that did not implement that PR and is confirmed by the Super can become a formal reviewer.

Claims, confirmations, withdrawals, and reassignments must be traceable through explicit records on the task Issue. GitHub comments and labels are not automatic mutual-exclusion locks; the Super's confirmation and reassignment records decide. After losing confirmation, the former owner stops writing. The new owner continues from saved, verifiable commits and does not overwrite the former worktree.

## 5. Autonomous feedback and wake-up

A Worker decides how to do its work, when to begin a work round, and how often to give routine feedback. It need not report every check, file edit, or passing thought.

These conditions should reach the Super early because waiting would affect others or exceed the Worker's authority:

- blocked by dependencies, environment, permissions, or acceptance criteria;
- discovering likely effects on scope, public interfaces, other roles, or existing evidence;
- a decision beyond the authorized scope or several plausible options that cannot be directly tested;
- an upcoming high-risk or irreversible operation;
- delivery is complete, or the Worker confirms it cannot finish within the current scope.

Otherwise, when to inspect pending work and whether to mention interest in the next task is up to the Worker. Do not poll, send heartbeats, or repeatedly confirm merely to appear active. A sleeping DSH Session does not start because GitHub changed; a Worker acts only when woken, after finishing previous work, or after receiving a pointer to available work from the Super. Automatic responses to external events require a separately implemented mechanism and are not guaranteed by this protocol.

A Worker does not ask the user directly or request confirmation. When the user must decide, the Worker explains the problem, evidence, and options to its Super. The Super reports through `mas_advisor_message` to the Strategist, who talks to the user. A short Super message telling a Worker that new ready work exists does not assign ownership or require a claim.

A Worker may contact a relevant registered Worker in the same team directly about a concrete technical matter — a public interface, dependency behavior, existing implementation, or a review of a PR it did not implement. Frequent discussion or anything affecting scope, ownership, or acceptance criteria should return to the task Issue or PR and be confirmed by the Super under the rules. Technical collaboration need not all pass through the Super, but no one may bypass the unique owner, independent review, or user authorization.

## 6. Records, messages, and progress

### 6.1 Authoritative locations

| Record | Primary content |
| --- | --- |
| Task Issue | Goal, scope, acceptance, dependencies, unique owner and confirmation, blockers, handoffs |
| PR | Implementation note, latest full commit, reproducible checks, evidence links, unconfirmed risks |
| Review | Reviewed full head SHA, conclusion, blockers, reasoning |
| Stage Issue | Stage goals and acceptance, protocol version, ready-task index, key decisions, real blockers, role responsibilities, evidence links |
| Role charter | Long-lived responsibility, interface boundaries, stable constraints, confirmed lessons and their basis; see the [role charter template](templates/role-charter.md) |
| Local runtime registry | Mapping of roles to live Sessions, presets, and owning Super; not a public audit document |

Write the authoritative text for a fact in one place only; other locations reference it. Stage progress comes first from task state, owners, PRs, reviews, and checks. A model should explain only actual blockers, tradeoffs, and next steps, not rewrite existing tests, risks, and evidence.

Use the [task Issue and delivery template](templates/task-delivery.md) for task, delivery, and review records. Templates are entry points; do not fill in inapplicable fields just to copy the template.

### 6.2 Messages should trigger action

Messages may go to the Super, to relevant registered Workers in the same team, or from the Super to the Strategist via `mas_advisor_message`. They carry handoffs, decision requests, unique-ownership confirmations, or changes someone must handle. Repeatable completion receipts, progress summaries, and attachments do not go into message bodies; give a locatable Issue, PR, and full SHA instead. Add one or two sentences only for the exception, risk, or choice that really needs the recipient's judgement now.

For example, a Worker finishing work may say only:

> Task `<task-issue>` is implemented in PR `<pull-request>` at head `<full SHA>`. Please arrange review.

The implementation note, test commands, results, evidence, and risks are already in the PR; do not copy them into the message. A Super's assignment or confirmation likewise need not restate the Issue body. Do not send routine “received”, “read”, or “still working” replies.

A first assignment can be treated as the Super already giving the task. Starting work means acceptance, so no extra acknowledgement is needed. If the Worker cannot accept it, sees a conflict, or does not understand it, explain once to the Super. Later autonomous claims still need the Worker's expression of intent and the Super's unique confirmation; those are not greetings to be removed.

## 7. Context, memory, and role charters

Long-lived identity does not mean retaining every conversation forever. A long-lived role exists so useful context continues to inform later decisions, not so every tool output and old message is permanently carried into the model.

Each long-lived role should have a short charter recording stable facts that can exist beyond one chat window: responsibility area, public interfaces, explicit non-responsibilities, long-lived constraints, relationships to other roles, and important tradeoffs with their basis. It is a maintenance agreement, not a work log. Update it when facts change; do not copy whole Issues, PRs, or architecture documents into it.

When a Worker resumes, accept the current task first, then check differences from the current version and existing charters. Locate changes through an explicit baseline, file version, or commit difference. Do not reread unchanged material already known in full, and do not let stale history outrank current code and evidence. Treat “persistent context” as neither a full project preload on every turn nor an unchanging memory.

A work session may be compacted or continued at a suitable point; role identity, charter, and responsibility are registered and carried by the Super. On continuation, rebuild context from the role charter, current Issue, open items, and verifiable evidence. Do not copy old conversations by default. Use inherited parent context only when it is genuinely required; give a Helper the smallest context needed for the current task.

## 8. Implementation, review, merge, and acceptance

1. A Worker implements the task in its dedicated branch and work area, starting from a verified baseline. Unrelated unfinished work must not enter the delivery. The author completes applicable self-checks and puts the implementation, latest full commit, and check evidence in a PR.
2. Once the author has completed necessary checks and the PR is ready for review, the Super may assign a session that did not implement it as reviewer, or confirm a qualified volunteer. The reviewer reads the actual diff, necessary callers, acceptance conditions, and test evidence. It does not automatically rerun tests that already validly cover the same commit, environment, and scope.
3. The reviewer records the full reviewed head SHA, whether it blocks, and the basis. The Super wakes the author to fix only substantive blockers; the author handles one group of blockers at a time. When new commits arrive, perform an incremental re-review against the reviewed baseline and impact; expand only when the base, interfaces, or evidence have changed enough to invalidate it. Non-blocking suggestions must not create an endless loop; they can become follow-up tasks or role-charter notes.
4. Before merging, the Super checks the latest full commit, independent review conclusion, required repository checks, unresolved conflicts, and target branch. Keep the PR open if authorization, evidence, or protection rules are unmet. After merging, verify the commits that actually landed in the target branch and their task association. Test failures, timeouts, and unverifiable results stay visible; do not present intermediate results as final delivery.
5. When the stage is complete, the Super gives the Strategist delivery entry points, acceptance steps, and corresponding commits for relay to the user. Passing automated checks is not the same as human acceptance. After user acceptance, close the relevant tasks and stage for the accepted scope and explicitly leave unfinished work for follow-up.

## 9. Cost, statistics, and organizational retrospectives

The Super decides whether to use multiple Workers, parallel tasks, long-lived roles, or extra review based on expected net benefit. Do not keep most long-lived roles constantly active, and do not assume every task must be delegated.

When the user sets resource limits at stage start or during work, the Strategist relays them to the Super, who turns them into checkable constraints and plans accordingly. Statistics follow actual calls and work results. Ineffective retries, repeated confirmations, and duplicate summaries are not “work”. If usage is unavailable, mark it unknown; do not substitute zero or an estimate for actual data.

At least examine in a stage retrospective: whether each role still has a reason to exist; which long-lived contexts actually reduced rebuilding or errors; how many wake-ups produced no new decision or delivery; whether tokens went mainly to first implementation, review, rework, or routine communication; and the actual cost and quality of each accepted task. If long-lived context no longer helps, parallel work only adds coordination, or messages no longer trigger action, the Super may reorganize without waiting for step-by-step user direction. Resource optimization still preserves independent review, necessary checks, traceable evidence, and user authorization.

## 10. Adoption and revision

This edition takes effect for stages adopted after it. A protocol update applies to the next stage by default. To switch an in-progress stage, the Super records the new version, affected tasks, and steps on the stage Issue, notifies relevant Workers, and continues only after acknowledgements. An in-progress task cannot be moved to new rules without notifying affected Workers and recording the handoff.

An implementation may change tool names and connections with DSH versions without changing the protocol's constraints: the user entry point, the distinction between long-lived roles and Helpers, unique ownership, independent review, GitHub as the authoritative record, and final user acceptance. Protocol changes must leave a new version and the stages to which it applies.

Implementation, installation, and verification are documented by the [dsh-mas README](../README.md), [reference](REFERENCE.md), and [verification note](VERIFICATION.md).
