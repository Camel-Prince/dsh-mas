# dsh-mas

**A small, persistent software team for DeepSeek Harness — with GitHub as the audit trail.**

`dsh-mas` is a standalone [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) plugin. You agree on a stage brief with one **Strategist (军师)**. The Strategist starts one **Super** for that stage only after you approve the exact `mas_super_start` command and full brief. The Super turns the brief into GitHub Issues, confirms one owner per task, and coordinates long-lived **Workers** working in branches and worktrees. Someone who did not implement a change reviews it independently. The Super merges at the reviewed commit SHA, and you accept the result.

> **Status:** early public preview, v0.2.2. Tested with DSH `0.3.0-rc.3`. Interfaces and storage schemas may change before 1.0.
>
> **License:** source-available under [MITNC-1.1](LICENSE), **not OSI open source** and not standard MIT. Read the [license summary](#license).

## Why not one agent or a plain workflow?

A single agent has to plan, implement, remember every interface, and review its own work in one growing context. That is workable for a small patch; on a long change it loses context and turns review into self-assessment.

A plain workflow is effective for known, fixed steps. `dsh-mas` is for evolving work where the task split and interfaces change: Workers keep their own long-lived context, can talk directly to relevant teammates, and the Super decides ownership, review, and merges while GitHub holds the evidence. It is a collaboration protocol plus DSH presets — not a background request router, scheduler, or autonomous orchestrator.

## Four modes

| Preset ID | Display name | Who starts it | Job |
| --- | --- | --- | --- |
| `mas-strategist` | **MAS Strategist (军师)** | You, in one ordinary DSH session | Discuss the brief; start, list, and message the stage Super. Read-only investigation and web access. No direct source writes or shell, and no Worker management, review, or merge. |
| `mas-super` | **MAS Super** | `mas_super_start`, after your approval | The coordinator for one stage under its Strategist. Split or accept ready tasks, confirm one owner per task, create/replace/retire Workers, arrange independent review, inspect GitHub evidence, and merge at the reviewed SHA. No direct shell or source-write tools. |
| `mas-worker` | **MAS Worker** | The Super, as a normal top-level session | Own agreed tasks, implement and test in the repository, keep branch/worktree work isolated, open PRs, and communicate with the Super and registered peers. Has the normal development toolset. |
| `mas-helper` | **MAS Helper** | A Strategist, Super, or Worker, as a native subagent | Bounded internal help such as searching, checking, or a small analysis. Has development tools but no team roster or messaging role, cannot claim work, and cannot be a formal reviewer. Not a team member. |

**There is only one user-facing window.** Stay in the Strategist session; it starts the Super for you. The Super creates Workers and the sessions appear in DSH, but you do not need to switch modes or relay messages. The Strategist is the user-to-team boundary. Super and Worker are formal team roles; Helper is internal to a session and is **not** a team member.

### Tools and permissions at a glance

| Capability | Strategist | Super | Worker | Helper |
| --- | --- | --- | --- | --- |
| Read-only file search and web research | Yes | Read/search only | Yes | Yes, within its task |
| Edit files, run shell, run development jobs | — | — | Yes | Yes, within its task |
| Native helper subagents | Yes | Yes | Yes | Only when the creator authorizes more |
| `mas_team_list` / `mas_message` | — | Yes | Yes | — |
| Worker lifecycle tools (`mas_worker_*`) | — | Yes | — | — |
| Super lifecycle tools (`mas_super_start/list/message`) | Yes | — | — | — |
| Role-scoped `mas_github_*` tools | — | Yes | Workers use ordinary `git` / `gh` through their terminal | — |
| Advisor report (`mas_advisor_message`) | Receives it | Yes, to its Strategist | — | — |
| Default permission | Session default | Session default | **`danger-full-access`** when the Super creates or replaces it | Inherits the caller |

<sub>*Workers created or replaced by `mas_worker_create` / `mas_worker_replace` get DSH's `danger-full-access` permission preset (Full Access). That means full file access without per-action approval prompts. See [Security boundaries](#security-boundaries).*</sub>

## Roles and the delivery lifecycle

A **stage** is one authorized piece of work described by a brief and tracked by a stage Issue. A **task** is a ready-scoped part of that stage. The invariant is simple: at most one confirmed owner per task, and the implementer is never the formal reviewer.

```text
                     one ordinary user window
User  <──────────────────────────>  MAS Strategist (军师)
                                          │
                         approves mas_super_start
                                          ▼
                          MAS Super (exactly one per stage)
                           │                     ▲
                 creates / │                     │ short evidence pointers
                confirms   ▼                     │
                           MAS Worker(s)  <── registered team messages
                                │
              branch + worktree │ PR with evidence
                                ▼
                     Independent reviewer
                                │
                     Super merges reviewed SHA
                                │
                       User accepts the result
```

GitHub is the durable record of the lifecycle, not the chat transcript:

```mermaid
flowchart LR
  I["GitHub Issue<br/>scope + acceptance"] --> C["Worker claims<br/>Super confirms one owner"]
  C --> B["Task branch<br/>and worktree"]
  B --> P["Pull request<br/>latest full SHA + evidence"]
  P --> R["Independent review<br/>non-implementer records SHA"]
  R --> M["Super merges<br/>at the reviewed SHA"]
  M --> A["User acceptance<br/>through the Strategist"]
```

1. **Issue.** The Super opens a task Issue with the objective, scope, dependencies, and acceptance criteria. For a new large piece of work, the Super names the first owner and starts it.
2. **Claim and unique Super confirmation.** A Worker expresses interest in a ready task. A claim is only an intent: until the Super records one confirmed owner on that Issue, the claimant does not own the task and must not start writing. The Super may also assign directly.
3. **Branch and worktree.** The owner starts from a verified baseline, uses a dedicated branch and worktree, and keeps unrelated unfinished work out of the delivery.
4. **Pull request.** The Worker opens a PR with the implementation, its latest full commit SHA, reproducible checks, and unresolved risks. Messages point to the PR instead of repeating the report.
5. **Independent review.** A different session that did not implement the change reads the diff, callers, tests, and acceptance conditions. The review records the exact reviewed SHA, a pass/block conclusion, and the reasons for any blocker.
6. **Merge at the reviewed SHA.** The Super checks the latest commit, independent review, required checks, conflicts, and target branch. `mas_github_merge_pr` requires the full 40-character reviewed `head_sha` and passes it to `gh pr merge --match-head-commit`.
7. **User acceptance.** A successful merge and green checks are not user acceptance. The Super reports the delivery evidence through `mas_advisor_message`; the Strategist relays it to you. Only the accepted scope is closed.

The full rules — including task splitting, feedback and wake-up, context boundaries, review, cost awareness, and record ownership — are in the [MAS collaboration protocol v1.1](docs/PROTOCOL.md). Fill-in forms are in [stage brief](docs/templates/stage-brief.md), [role charter](docs/templates/role-charter.md), and [task delivery](docs/templates/task-delivery.md); a project-level integration excerpt is in [examples/project-AGENTS.md](examples/project-AGENTS.md).

## Install

### Requirements

- **DSH `0.3.0-rc.3`** with the Web/Desktop Web profile. The service statically injects `storageDomain`, `sessionController`, `workspaceRegistry`, `workingDirectory`, `agentPresets`, `agents`, and `permissionPresets`; `mas_super_start` also needs a `userQuestions` provider to obtain approval. Without an answerer it fails without creating a Super.
- A Node.js runtime that can run DSH. **Verified in this preview:** Node `v22.22.0`, npm `11.11.1`, pnpm `12.29.0`, on macOS `13.2.1`. DSH `0.3.0-rc.3`'s own manifest declares `node: ^24.22.3 || >=26.13.1`; use a DSH-supported Node for a new installation rather than treating Node 22 as the supported baseline.
- A GitHub CLI (`gh`) login with access to the repository where the team will work. Check it yourself with `gh auth status`.

### Install your own `npm pack` output

There is no verified npm-registry publication and no release `.tgz` asset for this preview. Build a tarball from this repository; do not expect `dsh plugin add dsh-mas` to resolve from a registry.

```sh
git clone https://github.com/Camel-Prince/dsh-mas.git
cd dsh-mas
npm pack
# produces dsh-mas-0.2.2.tgz in this directory
dsh plugin --profile web add ./dsh-mas-0.2.2.tgz
```

If you use a tarball built or published later, pass its actual path and filename to the same command; do not assume a registry name.

The DSH plugin command forwards to the profile's package manager and installs the declared `zod` dependency. Host `@deepseek-ai/*` packages are peer dependencies and are supplied by DSH; they are not bundled into this package.

**Restart the DSH Web/Desktop process that serves the profile after installation.** Then open a new session and choose **MAS Strategist** (the 军师 role; preset ID `mas-strategist`). Do not start a Super manually for the normal flow: the Strategist creates the correctly configured one.

### Start a stage

1. In the Strategist session, describe the goal, scope, acceptance method, constraints, and what you authorize. Ask it to turn the discussion into a stage brief. The [stage brief template](docs/templates/stage-brief.md) lists the useful fields.
2. When the brief is ready, explicitly ask to start the stage. The Strategist calls `mas_super_start`. DSH then shows an approval question with the complete command — `stage`, `name`, and the full `prompt` — before anything is created. Review it and choose **Approve and start**. Choosing **Not now**, closing the question, or having no answerer available creates no Super and sends no brief.
3. After approval, the Super gets the brief and creates the stage Issue, task Issues, and any Workers. Ask the Strategist for the GitHub links, or inspect them yourself from the repository checkout:

```sh
gh issue list --state open --limit 20
gh issue view <issue-number> --comments
gh pr view <pr-number> --json url,headRefOid,reviewDecision,reviews,statusCheckRollup
```

You can track progress through the Strategist. GitHub holds the Issue, claim/confirmation, PR, review SHA, checks, and merge evidence; use those records rather than relying only on chat.

See the [standalone package verification note](docs/VERIFICATION.md) for what was actually exercised.

## Compatibility and status

- **Maturity:** early public preview, version `0.2.2`. The preset IDs are stable within this preview; tool descriptions, composition, and storage may still change before a 1.0 release.
- **Actually verified for this extraction:** DSH `0.3.0-rc.3`; Node `v22.22.0`; npm `11.11.1`; pnpm `12.29.0`; `gh 2.90.0`; macOS `13.2.1`. The isolated suite starts DSH against a temporary `DSH_HOME`, a temporary Git repository, and a tarball installed into a throwaway profile. It uses a local mock model and makes no paid-model calls.
- **Not verified here:** Windows, Linux, DSH versions other than `0.3.0-rc.3`, public npm-registry installation, cross-machine coordination, background GitHub polling, and automatic Super takeover. Do not assume those work from this preview.
- **Background:** the collaboration protocol was exercised in a large runtime refactor before this standalone extraction. That history is not part of this repository; this package is the clean public implementation.

## Security boundaries

Read these before giving the plugin a GitHub repository.

- **Workers have full access by default.** `mas_worker_create` and `mas_worker_replace` set new Workers to DSH's `danger-full-access` permission preset (Full Access): full file access and no per-action approval prompts. Helpers spawned by a Worker inherit that scope. The Super's permission is not changed. Use this only in repositories and task instructions you trust, and give only the authorization you intend. This is not a sandbox.
- **Direct-tool limits are not a sandbox.** The Strategist's and Super's lack of shell/source-write applies to their direct tools. Both can spawn Helpers that have development tools; those Helpers work under their creator's instruction and their result is the creator's responsibility. The protocol's ban on Strategist/Super implementation is a behavioral rule, not an enforcement boundary.
- **GitHub actions use the host account.** The Super's GitHub tools call the host `gh` CLI and its existing login. The plugin does not store a GitHub token. Those actions have whatever repository rights and audit identity the host `gh` account has. A shared GitHub account is **not** session identity: two sessions under one login remain distinguishable only by DSH's local role checks, not by GitHub.
- **No background GitHub listener.** `dsh-mas` does not poll GitHub or react to external events. Sessions are woken by DSH messages or completing work. A new Issue or review comment alone will not start a sleeping session; wake it explicitly through a configured DSH mechanism.
- **Single host and profile.** Roster, Super, and message routing data live in the current DSH profile's storage `dsh_mas_roster` and `dsh_mas_supers` domains. There is no cross-machine transfer, automatic Super replacement, or migration from another package's namespaces. An archived Session is not an active route.
- **Stage uniqueness is local and scoped.** `mas_super_start` registers one Super per `(Strategist Session, stage)`. This is not a global lock: the same stage string from another Strategist Session can create a second Super. Keep one Strategist for a stage, as the workflow assumes.
- **Role checks are host-enforced, not a GitHub permission boundary.** The plugin re-checks the caller's current preset and membership even when a tool is called directly. This does not change what the underlying host account or terminal can do. Do not rely on it to separate untrusted people sharing one account.
- **GitHub merge protection is explicit.** The merge tool accepts only a full 40-character head SHA, uses it as `--match-head-commit`, and records the selected merge method. Independent review and user acceptance are process controls; the tool cannot prove that the reviewer was independent.
- **No automatic start.** `mas_super_start` must show the complete command and wait for an explicit approval. If the user-question channel is unavailable, it fails without creating a Super.

Report sensitive findings privately as described in [SECURITY.md](SECURITY.md), not in a public issue.

## Uninstall and rollback

From a shell with the same DSH installation and profile:

```sh
dsh plugin --profile web remove dsh-mas
```

Then restart the DSH process. Removal does not delete existing DSH Session history or the profile's local storage domains. Back up the profile if you need it; do not hand-edit live storage. To roll back, install a known-good earlier tarball with the command above and restart. Storage schema and preset compatibility across versions are not guaranteed in this preview.

## License

`dsh-mas` is **source-available**, not OSI open source, under the [MIT + No Capture License 1.1 (MITNC-1.1)](LICENSE). It gives broad MIT-style rights to use, copy, modify, merge, publish, distribute, sublicense, and sell the work for non-Excluded Parties. It adds a conduct-based **No Capture** exclusion and reserves text-and-data-mining rights against certain model providers; “NC” does **not** mean Creative Commons NonCommercial. Commercial use and forks are permitted for everyone outside the exclusion. Read the full [LICENSE](LICENSE) for the definitions, safe harbors, and termination terms; this paragraph is a summary, not legal advice.

Third-party notices and the required MIT license texts for `zod` and the DSH peer packages are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [`licenses/`](licenses). DSH host packages are supplied by DSH, not bundled here.

## Project documents

- [MAS collaboration protocol v1.1](docs/PROTOCOL.md) — the operating rules
- [Stage brief template](docs/templates/stage-brief.md), [role charter template](docs/templates/role-charter.md), [task delivery template](docs/templates/task-delivery.md)
- [Project integration example](examples/project-AGENTS.md) — copyable `AGENTS.md` excerpt
- [Verification note](docs/VERIFICATION.md) — actual checks and limits
- [Changelog](CHANGELOG.md), [contributing](CONTRIBUTING.md), [security policy](SECURITY.md)

[中文 README](README.zh-CN.md)
