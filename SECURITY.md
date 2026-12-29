# Security policy

## Supported versions

`dsh-mas` is an early public preview. Security fixes target the latest published `0.2.x` release. Older preview versions may not receive fixes.

## Report a vulnerability privately

Use GitHub's private vulnerability reporting for this repository: open the **Security** tab and choose **Report a vulnerability**. If that form is unavailable, contact the repository owner through GitHub without publishing exploit details.

Do not open a public Issue, PR, discussion, or comment containing a vulnerability, credentials, tokens, private repository content, or personal data.

Include what you can:

- affected `dsh-mas` version and commit, DSH version, Node version, and operating system;
- the role or preset involved and the tool call or configuration that triggers the issue;
- reproduction steps and the actual versus expected result;
- impact and any evidence that the issue crosses a documented boundary.

Reports are handled on a best-effort basis; this preview does not promise a response SLA. Please allow time for a fix and coordinated disclosure before publishing details.

## Boundaries to consider

Some behavior is deliberate and documented, not a vulnerability by itself:

- Workers created through `mas_worker_create` / `mas_worker_replace` use DSH's `danger-full-access` permission preset. They can read and change files and run shell commands without per-action prompts. Only use the plugin in trusted repositories with explicit authorization.
- The GitHub tools use the host's `gh` login and its existing repository rights. The plugin does not store a GitHub token. A shared GitHub account is not a per-session identity.
- State is local to the current DSH profile and host. There is no cross-machine transport or background GitHub listener.
- Role checks are enforced by the plugin in the host Session context, not by GitHub or the operating system.

Reports about DSH itself, a host package, `gh`, or a model provider belong with the relevant upstream project.
