# Standalone verification note

Date: 2026-12-29. This note records checks actually run for the standalone `dsh-mas` `0.2.2` preview and the limits of those checks.

## Environment

- DSH `0.3.0-rc.3`
- Node `v22.22.0`, npm `11.11.1`, pnpm `12.29.0`
- GitHub CLI `2.90.0`, Git `2.37.1 (Apple Git-137.1)`
- macOS `13.2.1`

DSH `0.3.0-rc.3` itself declares `node: ^24.22.3 || >=26.13.1`. The checks below ran under the Node 22.22.0 already installed in this environment; new installations should use a Node version that DSH supports.

## Commands and outcomes

### Unit and package-content checks

```sh
npm run test:unit
```

Result: **passed**. The run covers:

- `test/github.test.mjs`: Issue/PR normalization through a fake `gh`, argument-array invocation (not a shell), and a required full 40-character head SHA plus merge method.
- `test/package.test.mjs`: standalone manifest and exports; `zod` retained; DSH-only peer dependency set; neutral `dsh_mas_roster` / `dsh_mas_supers` domain declarations; version-matched install/removal commands in both READMEs; and an `npm pack --dry-run --json` inventory containing runtime files, both READMEs, `LICENSE`, `THIRD_PARTY_NOTICES.md`, all five copied third-party license texts, `docs/REFERENCE.md`, and all eight hero SVGs.
- `test/docs.test.mjs`: local Markdown file targets and same-document anchors resolve; both READMEs link the four generated hero variants for their language with light, dark and narrow media conditions, and their alt text matches the SVG description; the eight SVGs are current with `scripts/hero.mjs`, self-contained, raster-free, and labelled in the right language; the reference uses the neutral storage names; all public text files are checked for private absolute host paths and old-brand references.

### Homepage rendering checks

The old live repository homepage was captured before the rewrite at 1440×1000 and 390×844, in light and dark mode, in headless Chrome. The candidate READMEs were rendered from the GitHub Markdown API (GFM, repository context) with `github-markdown-css` 5.8.1 in headless Chrome at the repository-home content widths, 838 px and 324 px, in both themes. The Markdown API round-trip keeps the `<source media>` attributes and the image's `width="100%"`; each render selected the expected source — the 1280×838 desktop hero at 838 px and the 600×1190 compact hero at 324 px — with the light or dark palette matching the page. The screenshots and notes are kept outside the package as review evidence and are not committed.

Two reviewers with no prior project context (one reading English, one Chinese) read only the rendered opening screen and retold what the product is, why it helps and how a stage moves. Their findings about role names, who forms the team, where the record lives and how acceptance happens were revised before review; a second read of the revised first screen confirmed the gaps were addressed.

All visible hero text tokens were audited against their painted backgrounds in both themes (light minimum 5.09:1, dark minimum 5.41:1). The light desktop return label uses a dedicated amber text token that measures 5.82:1. The quickstart clone command `gh repo clone Camel-Prince/dsh-mas` was exercised against the public repository on 2026-12-29 and checked out `dff994e`; the temporary checkout was removed afterwards.

The published `main` at `e414ac1` was then checked on the real GitHub pages (English repository home and Chinese README blob, 1440×1000 and 390×844, light and dark, with GitHub's own page chrome). All eight hero variants were served with the expected `currentSrc` for language, theme and viewport; the raw SVG and README URLs returned 200 and matched the commit byte for byte; no image was broken and the page itself had no horizontal overflow. That live pass exposed one gap in the local harness: GitHub's real 13.6 px monospace code block (248 px of inner width in the narrow column) still gave the quickstart and removal blocks 30 px (English) and 22 px (Chinese) of internal horizontal scroll. The follow-up commit on top of `e414ac1` wraps the clone, add and remove commands with valid shell continuations so every line fits; the logical commands are unchanged.

### Isolated DSH harness

```sh
npm run test:isolated
```

Result: **passed**. The harness:

1. creates a temporary `DSH_HOME` and a temporary Git repository;
2. runs `npm pack` from the checkout and installs the resulting `dsh-mas-0.2.2.tgz` into a throwaway DSH profile with the package manager's offline mode enabled;
3. starts DSH on port `0` with the installed package, a local mock LLM adapter, and an in-process probe;
4. runs eight stages against that installed tarball.

For a cold-cache, network-free install, the harness packs the `zod` copy already shipped inside the installed DSH (`4.6.6`, matching the package's declared dependency) and uses a temporary profile override pointing at that local tarball. The package's normal install path was separately exercised against the registry in the disposable `web` profile check described below. This test-only override avoids a registry fetch; it does not change the published dependency declaration or bundle `zod` in the tarball.

Stages passed:

- **A** — Super/Worker tool boundaries, two ordinary top-level Workers, default `danger-full-access` Worker permission, team messages, worktree enter/exit, a Helper without team tools, and storage domain names `dsh_mas_roster` and `dsh_mas_supers`.
- **B** — roster, Worker Sessions, messages, permission, and Session titles survive a DSH process restart.
- **C** — retire blocks the role; replace creates a new Session, retains the role history, and sets full access.
- **D** — a Worker lacks Super-only administration tools and cannot bypass the host service check after replacement.
- **E** — concurrent creates for one role leave exactly one active owner.
- **F** — a blank Session selecting `mas-super` before its first turn is recognized as the Super.
- **G** — the Strategist is correctly scoped; `mas_super_start` shows the exact command and full prompt in an approval question; declining creates nothing and does not consume the stage; approval creates one ordinary top-level `mas-super`, sends the brief, records `approved_at` and `brief_sha256`, and allows bidirectional Strategist/Super messages; duplicate stages and cross-role calls fail.
- **H** — the Strategist/Super relationship survives another DSH process restart.

The harness ran the profile install with package-manager offline mode and a local mock model, and made no GitHub call. It prints the temporary directory and cleans it up after a successful run unless `--keep` is supplied.

### Packaging

```sh
npm pack --dry-run --json
```

The tarball contains 40 files in `dsh-mas-0.2.2.tgz`, including `LICENSE`, `THIRD_PARTY_NOTICES.md`, all `licenses/*.txt`, `cordis.patch.yml`, `locale/*.json`, runtime `src/*.js`, both READMEs, the eight hero SVGs under `docs/assets/`, `docs/REFERENCE.md`, the other docs, and the project integration example. Tests and the hero generator script are not part of the tarball.

### Disposable `web`-profile install

The tarball was installed in a fresh temporary `DSH_HOME` using the documented profile name:

```sh
DSH_HOME="<temporary-dsh-home>" dsh --profile web --dump-config
DSH_HOME="<temporary-dsh-home>" dsh plugin --profile web add ./dsh-mas-0.2.2.tgz
DSH_HOME="<temporary-dsh-home>" dsh --profile web --dump-config
DSH_HOME="<temporary-dsh-home>" dsh --profile web --no-open --port 0
```

The install exited `0`, and the composed profile referenced `dsh-mas`, `mas-team-service`, and all four MAS presets and their tool plugins. Starting the disposable profile on port `0` succeeded and the process stayed up with a local `127.0.0.1` URL; it was stopped after the check. The package manager resolved `zod` from the registry for this normal install path and reported the four `@deepseek-ai/*` peers as absent from the profile-local dependency tree; DSH supplies those host peers. No production profile, port, or data was used.

### License and notice verification

The upstream [MITNC v1.1 `LICENSE`](https://raw.githubusercontent.com/the-shop/mitnc/v1.1/LICENSE) was fetched directly at tag `v1.1`: 7,919 bytes, 119 lines, SHA-256 `0949c23956044756098dd944286457dcaceb2d894a81a5b9e5705468c3a9b35b`.

`LICENSE` in this repository differs from that upstream file in exactly one line: the copyright line is `Copyright (c) 2026 Camel-Prince` in place of the upstream line. A unified diff shows no other change. The resulting file has SHA-256 `d2c43e622cfc7a08de002b572ed66614c20cbc672bdef210572a6852bbd34916`.

The five texts under `licenses/` were compared byte-for-byte with the installed packages: `zod` 4.6.6, `@deepseek-ai/cordis` 4.2.1, `@deepseek-ai/dsh-llm` 0.3.0-rc.3, `@deepseek-ai/dsh-storage-domain` 0.3.0-rc.3, and `@deepseek-ai/dsh-tools` 0.3.0-rc.3. All five matched. Their texts are reproduced in `THIRD_PARTY_NOTICES.md`.

## What remains unverified

- No paid model was called and no real model-backed multi-hour stage was run for this standalone extraction.
- No real GitHub mutation (Issue creation, comment, close, or merge) was executed by this extraction's automated suite. The GitHub adapter tests use a fake `gh`; the isolated suite's optional live read path was not enabled.
- No browser interaction with the DSH GUI was automated. Installation was exercised through the DSH CLI and tarball/profile loading.
- Windows, Linux, other DSH releases, npm-registry publication, cross-machine coordination, background GitHub polling, and automatic Super handoff are outside the verified scope.
