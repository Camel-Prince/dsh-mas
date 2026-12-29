# dsh-mas reference

This file holds the detail behind the [README](../README.md): the exact preset mapping, tool surfaces, compatibility scope, installer behavior, security boundaries, and rollback. The [collaboration protocol](PROTOCOL.md) states the operating rules; the [verification note](VERIFICATION.md) records the checks actually run.

## Roles and presets

| Preset ID | Display name | Who starts it | Job |
| --- | --- | --- | --- |
| `mas-strategist` | **MAS Strategist (军师)** | You, in one ordinary DSH session | Discuss the brief; start, list, and message the stage Supervisor. Read-only investigation and web access. No direct source writes or shell, and no Worker management, review, or merge. |
| `mas-super` | **MAS Super** | `mas_super_start`, after your approval | The coordinator for one stage under its Strategist. Split or accept ready tasks, confirm one owner per task, create/replace/retire Workers, arrange independent review, inspect GitHub evidence, and merge at the reviewed version. No direct shell or source-write tools. |
| `mas-worker` | **MAS Worker** | The Supervisor, as a normal top-level session | Own agreed tasks, implement and test in the repository, keep work isolated in its own branch and separate working copy, open PRs, and communicate with the Supervisor and registered peers. Has the normal development toolset. |
| `mas-helper` | **MAS Helper** | A Strategist, Supervisor, or Worker, as a native subagent | Bounded internal help such as searching, checking, or a small analysis. Has development tools but no team roster or messaging role, cannot claim work, and cannot be a formal reviewer. Not a team member. |

**There is only one user-facing window.** Stay in the Strategist session; it starts the Supervisor for you. The Supervisor creates Workers and the sessions appear in DSH, but you do not need to switch modes or relay messages. The Strategist is the user-to-team boundary. Supervisor and Worker are formal team roles; Helper is internal to a session and is **not** a team member.

## Tools and permissions at a glance

| Capability | Strategist | Supervisor | Worker | Helper |
| --- | --- | --- | --- | --- |
| Read-only file search and web research | Yes | Read/search only | Yes | Yes, within its task |
| Edit files, run shell, run development jobs | — | — | Yes | Yes, within its task |
| Native helper subagents | Yes | Yes | Yes | Only when the creator authorizes more |
| `mas_team_list` / `mas_message` | — | Yes | Yes | — |
| Worker lifecycle tools (`mas_worker_*`) | — | Yes | — | — |
| Supervisor lifecycle tools (`mas_super_start/list/message`) | Yes | — | — | — |
| Role-scoped `mas_github_*` tools | — | Yes | Workers use ordinary `git` / `gh` through their terminal | — |
| Advisor report (`mas_advisor_message`) | Receives it | Yes, to its Strategist | — | — |
| Default permission | Session default | Session default | **`danger-full-access`** when the Supervisor creates or replaces it | Inherits the caller |

The permission setting is not a sandbox. Workers created or replaced by `mas_worker_create` / `mas_worker_replace` get DSH's `danger-full-access` permission preset (Full Access): full file access without per-action approval prompts. See [Security boundaries](#security-boundaries).

## Compatibility and status

- **Maturity:** early public preview, version `0.2.2`. Preset IDs are stable within this preview; tool descriptions, composition, and storage may still change before a 1.0 release.
- **Actually verified for this extraction:** DSH `0.3.0-rc.3`; Node `v22.22.0`; npm `11.11.1`; pnpm `12.29.0`; `gh 2.90.0`; macOS `13.2.1`. The isolated suite starts DSH against a temporary `DSH_HOME`, a temporary Git repository, and a tarball installed into a throwaway profile. It uses a local mock model and makes no paid-model calls.
- **Not verified here:** Windows, Linux, DSH versions other than `0.3.0-rc.3`, public npm-registry installation, cross-machine coordination, background GitHub polling, and automatic Supervisor takeover. Do not assume those work from this preview.

DSH `0.3.0-rc.3` itself declares `node: ^24.22.3 || >=26.13.1`. The checks ran under the Node 22.22.0 already installed in the verification environment; for a new installation, use a Node version that DSH supports.

## Install details

### Requirements

- **DSH `0.3.0-rc.3`** with the Web/Desktop Web profile. The service statically injects `storageDomain`, `sessionController`, `workspaceRegistry`, `workingDirectory`, `agentPresets`, `agents`, and `permissionPresets`. `mas_super_start` also needs a `userQuestions` provider to obtain approval. Without an answerer it fails without creating a Supervisor.
- A Node.js runtime that can run DSH. See the verified environment and Node caveat under [Compatibility and status](#compatibility-and-status).
- A GitHub CLI (`gh`) login with access to the repository where the team will work. Check it yourself with `gh auth status`.

### Build and install the tarball

There is no verified npm-registry publication and no release `.tgz` asset for this preview. Build a tarball from this repository; do not expect `dsh plugin add dsh-mas` to resolve from a registry.

```sh
gh repo clone \
  Camel-Prince/dsh-mas
cd dsh-mas
npm pack
# produces dsh-mas-0.2.2.tgz in this directory
dsh plugin --profile web \
  add ./dsh-mas-0.2.2.tgz
```

If you use a tarball built or published later, pass its actual path and filename to the same command. The DSH plugin command forwards to the profile's package manager and installs the declared `zod` dependency. Host `@deepseek-ai/*` packages are peer dependencies supplied by DSH; they are not bundled into this package. **Restart the DSH Web/Desktop process that serves the profile after installation.** Then open a new session and choose **MAS Strategist** (preset ID `mas-strategist`). Do not start a Supervisor manually for the normal flow: the Strategist creates the correctly configured one.

### Start and inspect a stage

The [README](../README.md#your-first-stage) covers the first-run approval gate. Once a stage is running, GitHub holds the durable record; these commands show it:

```sh
gh issue list --state open --limit 20
gh issue view <issue-number> --comments
gh pr view <pr-number> --json url,headRefOid,reviewDecision,reviews,statusCheckRollup
```

The Issue, claim and confirmation, PR, review version, checks, and merge evidence are the authoritative record; use them rather than relying only on chat. You can also ask the Strategist for the same links.

## Security boundaries

Read these before giving the plugin a GitHub repository.

- **Workers have full access by default.** `mas_worker_create` and `mas_worker_replace` set new Workers to DSH's `danger-full-access` permission preset (Full Access): full file access and no per-action approval prompts. Helpers spawned by a Worker inherit that scope. The Supervisor's permission is not changed. Use this only in repositories and task instructions you trust, and give only the authorization you intend. This is not a sandbox.
- **Direct-tool limits are not a sandbox.** The Strategist's and Supervisor's lack of shell/source-write tools applies to their direct tools. Both can spawn Helpers that have development tools; those Helpers work under their creator's instruction and their result is the creator's responsibility. The protocol's ban on Strategist/Supervisor implementation is a behavioral rule, not an enforcement boundary.
- **GitHub actions use the host account.** The Supervisor's GitHub tools call the host `gh` CLI and its existing login. The plugin does not store a GitHub token. Those actions have whatever repository rights and audit identity the host `gh` account has. A shared GitHub account is **not** session identity: two sessions under one login remain distinguishable only by DSH's local role checks, not by GitHub.
- **No background GitHub listener.** `dsh-mas` does not poll GitHub or react to external events. Sessions are woken by DSH messages or completing work. A new Issue or review comment alone will not start a sleeping session; wake it explicitly through a configured DSH mechanism.
- **Single host and profile.** Roster, Supervisor, and message routing data live in the current DSH profile's storage `dsh_mas_roster` and `dsh_mas_supers` domains. There is no cross-machine transfer, automatic Supervisor replacement, or migration from another package's namespaces. An archived Session is not an active route.
- **Stage uniqueness is local and scoped.** `mas_super_start` registers one Supervisor per `(Strategist Session, stage)`. This is not a global lock: the same stage string from another Strategist Session can create a second Supervisor. Keep one Strategist for a stage, as the workflow assumes.
- **Role checks are host-enforced, not a GitHub permission boundary.** The plugin re-checks the caller's current preset and membership even when a tool is called directly. This does not change what the underlying host account or terminal can do. Do not rely on it to separate untrusted people sharing one account.
- **GitHub merge protection is explicit.** The merge tool accepts only a full 40-character head SHA, uses it as `--match-head-commit`, and records the selected merge method. Independent review and user acceptance are process controls; the tool cannot prove that the reviewer was independent.
- **No automatic start.** `mas_super_start` must show the complete command and wait for an explicit approval. If the user-question channel is unavailable, it fails without creating a Supervisor.

Report sensitive findings privately as described in [SECURITY.md](../SECURITY.md), not in a public issue.

## Uninstall and rollback

From a shell with the same DSH installation and profile:

```sh
dsh plugin --profile web \
  remove dsh-mas
```

Then restart the DSH process. Removal does not delete existing DSH Session history or the profile's local storage domains. Back up the profile if you need it; do not hand-edit live storage. To roll back, install a known-good earlier tarball with the command above and restart. Storage schema and preset compatibility across versions are not guaranteed in this preview.

## License

`dsh-mas` is **source-available**, not OSI open source, under the [MIT + No Capture License 1.1 (MITNC-1.1)](../LICENSE). It gives broad MIT-style rights to use, copy, modify, merge, publish, distribute, sublicense, and sell the work for non-Excluded Parties. It adds a conduct-based **No Capture** exclusion and reserves text-and-data-mining rights against certain model providers; “NC” does **not** mean Creative Commons NonCommercial. Commercial use and forks are permitted for everyone outside the exclusion. Read the full [LICENSE](../LICENSE) for the definitions, safe harbors, and termination terms; this paragraph is a summary, not legal advice.

Third-party notices and the required MIT license texts for `zod` and the DSH peer packages are in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) and [`licenses/`](../licenses). DSH host packages are supplied by DSH, not bundled here.
