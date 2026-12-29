# Contributing to dsh-mas

`dsh-mas` is an early public preview of a standalone DeepSeek Harness plugin. Small, well-evidenced changes are welcome.

## Before you start

- Use GitHub Issues for reproducible bugs and focused proposals. Do not include credentials, private repository content, personal paths, or security-sensitive findings; follow [SECURITY.md](SECURITY.md) for those.
- To report a behavior change, state the user-visible problem, the relevant protocol or preset boundary, and the checks that demonstrate the result.
- Work on a focused branch. Do not mix unrelated refactors, formatting, or documentation rewrites into the same change.

## Local checks

Use DSH `0.3.0-rc.3`, a Node runtime that can run DSH, and the repository's package manager available on `PATH`.

```sh
npm test
npm pack --dry-run --json
```

`npm test` runs the GitHub adapter unit tests, package-content checks, and the isolated DSH harness. The harness creates a temporary `DSH_HOME`, a temporary Git repository, packs this checkout, installs the tarball into a throwaway profile, and drives DSH with a local mock model. It does not call GitHub or a paid model. For a network-free run, it packs the matching `zod` already shipped with the installed DSH and uses a temporary profile override while enabling the package manager's offline mode; the normal installation path still resolves the declared `zod` dependency from a registry.

For documentation changes, also run your Markdown link checker and check for stale references to renamed tools or storage domains. Changes to presets, tool descriptions, approval text, or fixtures must update both the English and Chinese README when those texts are described there.

The README hero images are generated: edit `scripts/hero.mjs`, then run `npm run hero`. The eight language/theme/layout copies stay in sync through that one file, and `npm test` (also `npm run check:hero`) fails if the committed SVGs under `docs/assets/` are stale. Do not hand-edit those SVGs, and keep the homepage short by putting role, tool, compatibility, security, install, and legal detail in `docs/REFERENCE.md`.

## Compatibility and public scope

- Preserve the per-stage roles (`mas-strategist`, `mas-super`, `mas-worker`, `mas-helper`), role checks, and the requirement that `mas_super_start` obtain explicit user approval before creating anything.
- Storage domains are part of the local data contract. A rename or schema change needs tests and a clear compatibility note.
- Do not add host package code, credentials, generated logs, or local run data to this repository. DSH peer packages stay peer dependencies.
- Keep public documents standalone. Do not add private links, internal issue references, customer data, or personal filesystem paths.

## License

By contributing, you agree that your contribution is provided under the project's [MITNC-1.1 license](LICENSE). Only submit work you have the right to license this way. Preserve third-party copyright and license notices; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). If a dependency changes, update its notice and the license text under [`licenses/`](licenses) as needed.

Maintainers review changes for correctness, evidence, scope, and compatibility. Passing tests is necessary but not a guarantee of acceptance.
