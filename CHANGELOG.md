# Changelog

All notable changes to the standalone `dsh-mas` package are recorded here. This changelog begins with the first standalone public preview.

## [Unreleased]

- Rewrote both READMEs as a short product introduction: one plain-language promise, the approval-to-acceptance story in everyday words, and a compact security summary. Full preset, tool, permission, compatibility, install and legal reference moved to `docs/REFERENCE.md`.
- Replaced the ASCII and Mermaid homepage diagrams with original vector hero illustrations in English and Chinese, in wide and compact mobile layouts generated from `scripts/hero.mjs`. The hero uses one self-contained forest palette so it reads as a deliberate deep-green editorial card on both GitHub themes and GitHub's `themed-picture` runtime cannot rewrite a theme source.
- Wrapped the narrow quickstart and removal commands with valid shell continuations so GitHub's own monospace metrics fit the mobile column.
- Strengthened documentation and package checks: generated hero assets must be current and self-contained, every hero variant must be linked from its README and shipped in the tarball, and public text is scanned for old-brand and private-path references.

## [0.2.2] - 2026-12-29

First standalone public preview.

- Packaged independently as the unscoped package `dsh-mas`, with an explicit package-file whitelist and a tarball that includes its license and third-party notices.
- Provides the four MAS presets: `mas-strategist` (军师), `mas-super`, `mas-worker`, and `mas-helper`.
- Keeps the user-facing Strategist entry point and approval-gated `mas_super_start`: the complete startup command and brief are shown before a `mas-super` Session is created and sent the brief.
- Uses neutral local storage domains, `dsh_mas_roster` and `dsh_mas_supers`.
- Retains the host `gh` integration for Issue/PR evidence and explicit reviewed-SHA merges, and the `danger-full-access` default for Super-created Workers.
- Localizes the package's built-in messages and tool descriptions to English. A Chinese package description and Chinese README are included.
- Adds standalone protocol, templates, project integration example, security policy, contribution guide, and public verification notes.
- Includes local mock-model DSH integration coverage for package loading, roles, messages, restart persistence, approval gates, and storage namespace names. The isolated tarball install runs with package-manager offline mode.
