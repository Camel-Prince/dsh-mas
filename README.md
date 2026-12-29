# dsh-mas

**One conversation. A small team behind it. Work you can check.**

`dsh-mas` is a plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH) for work that is too big for one chat: you plan with the Strategist, the one assistant you talk to. When you approve the plan, a Supervisor takes over — splitting the work, bringing in Workers (AI specialists who each remember their own part of the job), and having someone who did not write the code check the change before it merges. The work is recorded in your GitHub repository — issues, changes, independent review and the merge — and you stay in control from the first message to final acceptance.

> **Early public preview.** dsh-mas v0.2.2, tested with DSH `0.3.0-rc.3`. [Source-available](LICENSE), [not OSI open source](#license).

<picture>
  <source media="(prefers-color-scheme: dark) and (max-width: 1100px)" srcset="https://raw.githubusercontent.com/Camel-Prince/dsh-mas/main/docs/assets/hero-en-dark-mobile.svg">
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/Camel-Prince/dsh-mas/main/docs/assets/hero-en-dark.svg">
  <source media="(max-width: 1100px)" srcset="https://raw.githubusercontent.com/Camel-Prince/dsh-mas/main/docs/assets/hero-en-light-mobile.svg">
  <img src="https://raw.githubusercontent.com/Camel-Prince/dsh-mas/main/docs/assets/hero-en-light.svg" alt="A flow through one stage. You and the Strategist talk both ways in one window. You approve the start after seeing the full plan. Only then does the Strategist start one Supervisor, who coordinates the work and brings in Workers, each keeping their own memory. A Worker sends a change for review to a Reviewer who did not write it. GitHub records the Issue, the pull request and the merge of the exact reviewed version. The result returns through the Strategist, and you accept it." width="100%">
</picture>

*One window for you. Behind it: your Strategist, one Supervisor (shown as MAS Super in DSH), Workers, and a reviewer who did not write the change. GitHub holds the record.*

## Why it helps

- **Lead from one place.** You stay in one conversation with the Strategist. It turns your goal into a clear brief, handles the handoffs, and starts the team only after you approve.
- **Get an independent review.** Workers each keep their own working memory, so no one has to hold the whole job in one head. A reviewer who did not write the change checks it against the brief before anything merges.
- **Check the record.** Scope, ownership, code, review and merge live in GitHub Issues and pull requests. You can see exactly what was agreed, what was reviewed, and what shipped.

## How a stage moves

A **stage** is one round of work you authorize — for example, “add offline export to the reporting page”. You and the Strategist write a short **stage brief** first: the goal, the limits, and what acceptance looks like.

1. **You plan in one window.** You describe the job to the Strategist, your planner and only contact. It helps turn your goal, limits and acceptance into that brief. You never need to juggle roles or relay messages.
2. **You approve the start.** When you ask to begin, DSH shows the complete brief and the exact command for starting the Supervisor. Nothing is created until you choose **Approve and start**. Choosing **Not now**, closing the prompt, or having no answerer creates nothing and sends nothing.
3. **A team takes shape.** The Strategist starts one Supervisor for the stage (shown as MAS Super in DSH). The Supervisor splits the work into tasks, confirms exactly one Worker as the owner of each task, and starts Workers — specialists who each keep their own working memory.
4. **Work gets a fresh pair of eyes.** A Worker opens a pull request (a proposed change). A reviewer who did not write the change checks it against the brief and records the exact version it reviewed. The Supervisor merges that reviewed version, not a later surprise.
5. **GitHub keeps the evidence.** Issues record scope and ownership. Pull requests record the change, checks and review. The merge points at the exact version that was reviewed.
6. **You accept the result.** The result comes back to you through the Strategist. When you are satisfied, tell the Strategist you accept. Green checks and a merged pull request are not acceptance — only you can declare the work done.

## Who does what

- **Strategist** — your planner and only contact. It shapes the brief with you, starts the stage after your approval, and carries questions, reports and acceptance back and forth. It does not edit code itself.
- **Supervisor** (shown as **MAS Super** in DSH) — runs one stage. It decides how to split the work, confirms exactly one Worker as the owner of each task, arranges independent review, and merges the reviewed version. It does not edit code itself.
- **Workers** — specialists who each keep their own context, meaning their own working memory of the job. They own tasks, work in a separate copy of the repository, run checks, and open pull requests. They can talk to each other about the work; ownership, scope and acceptance still go through the Supervisor.
- **Reviewer** — a different conversation that did not write the change, confirmed by the Supervisor. It reads the change and the brief, then records a pass or a block against the exact version it reviewed.
- **Helper** — optional extra help a role can request for a small, bounded task. A Helper is not a team member: it cannot own a task or serve as the formal reviewer.

## Get started

You need DSH `0.3.0-rc.3` (Web or Desktop Web profile), a Node.js runtime that DSH supports, and a GitHub CLI login that can reach your repository — check with `gh auth status`.

This preview is not published on npm. Build the package from source:

```sh
gh repo clone \
  Camel-Prince/dsh-mas
cd dsh-mas
npm pack
dsh plugin --profile web \
  add ./dsh-mas-0.2.2.tgz
```

Restart the DSH app that serves this profile. Open a new chat session and choose **MAS Strategist** (preset `mas-strategist`). Do not start a Supervisor yourself — the Strategist does that, after your approval.

### Your first stage

1. Tell the Strategist what you want, what is off-limits, and how you will judge the result. Ask it to turn the discussion into a stage brief.
2. Ask it to start. DSH shows the complete brief and exact command, then asks you to choose **Approve and start**. Choose **Not now** to stop; nothing is created or sent.
3. Stay in the same conversation to follow progress and answer decisions. To check for yourself, open the GitHub links the Strategist gives you: they lead to the Issue, the pull request, the independent review and the merge.

To remove it later, run the command below and restart DSH. Chat history and local storage remain; the [reference](docs/REFERENCE.md) covers rollback.

```sh
dsh plugin --profile web \
  remove dsh-mas
```

## Before you rely on it

- **Workers have full access by default.** Workers created by the Supervisor start with DSH's **Full Access** setting (`danger-full-access`): they can read and edit files and run shell commands without asking each step. Use trusted repositories and task instructions only, and give only the authorization you intend. This is not a sandbox.
- **GitHub actions use your login.** The Supervisor's GitHub tools call your installed `gh` CLI and its existing login. The plugin does not store a GitHub token. Those actions carry whatever repository rights and audit identity that account has. A shared GitHub account is **not** a separate identity for each conversation.
- **Local, explicit, and not a background service.** State stays in the current DSH profile on this machine. Nothing polls GitHub or wakes a sleeping session; DSH messages do that explicitly. There is no cross-machine handoff or automatic Supervisor takeover.
- **The protocol is a rulebook, not a sandbox.** The Strategist and Supervisor have no direct code-editing tools, but they can ask Helpers that do. Independent review is arranged and recorded, not cryptographically proven. The approval gate is enforced: with no answerer for the confirmation prompt, no Supervisor is created.

Read the full [security boundaries](docs/REFERENCE.md#security-boundaries) and [compatibility notes](docs/REFERENCE.md#compatibility-and-status), and report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

## License

`dsh-mas` is **source-available**, not OSI open source, under the [MIT + No Capture License 1.1](LICENSE). In plain terms it grants broad permission to use, modify and sell the work, with a conduct-based “No Capture” exclusion and reserved text-and-data-mining rights against certain model providers. “NC” does **not** mean non-commercial. The full [LICENSE](LICENSE) has the definitions and termination terms; this is a summary, not legal advice. Third-party notices and MIT texts are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [`licenses/`](licenses).

## More

- [Reference](docs/REFERENCE.md) — presets, tools and permissions, compatibility, install internals, security boundaries, rollback
- [Collaboration protocol](docs/PROTOCOL.md) · [stage brief template](docs/templates/stage-brief.md) · [role charter template](docs/templates/role-charter.md) · [task delivery template](docs/templates/task-delivery.md)
- [Project integration example](examples/project-AGENTS.md) · [verification note](docs/VERIFICATION.md) · [changelog](CHANGELOG.md) · [contributing](CONTRIBUTING.md) · [security](SECURITY.md)
- [中文 README](README.zh-CN.md)
