# Changelog

All notable changes to `harness-rating` are recorded here.

This project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
The CLI version is independent of the rubric version.

## [0.1.4] - 2026-11-29

Check fixes found by rating the most-starred repository in each major language
(#21), and a new kind of evidence for C1 and C2. The rubric is still v0.1.0, but
repositories outside the JavaScript and Python ecosystems may now get a
different score or level.

### Changed

- C1 and C2 also pass when a GitHub Actions `run` step runs a test or lint
  command: an argument after the program is `test` or `tests` (C1), or `lint`,
  `linters`, `vet`, or `clippy` (C2). New tools count without a new config file
  name. `echo test`, `cd tests`, job and step names, and linters of docs, YAML,
  workflows, commits, spelling, or links do not count. When C1 or C2 fails, the
  detail names a CI job or step called test or lint as a hint (#90, ADR 0012).
- C2 also counts a `lint` target in the root `Makefile` or `justfile` (#90).

### Fixed

- C3 no longer asks for a Python type checker just because a repository has a
  few Python scripts. Python counts only when the root has a Python manifest
  (`pyproject.toml`, `setup.py`, `setup.cfg`, `requirements.txt`, `Pipfile`) or
  a Python type checker configuration. Before this, Go, Rust, Java, C#, Dart,
  Swift, and C repositories with helper scripts failed C3 (#74, ADR 0010).
- C3 no longer asks for a `tsconfig.json` when TypeScript files appear without a
  root `package.json` or any `tsconfig*.json`, such as test inputs in a Perl
  repository (#83, ADR 0011).
- C1 recognizes `pubspec.yaml`, `Package.swift`, PHPUnit config files, and a
  root .NET solution or project file as test commands, and finds tests in
  SwiftPM `Tests/` directories and .NET `*.Tests` projects (#75).
- C1 recognizes a `build.zig` with a `test` step, an R package `DESCRIPTION`,
  and Bazel's `MODULE.bazel`, `WORKSPACE`, and `WORKSPACE.bazel` as test
  commands, and finds Zig `test` blocks as tests (#82, #84).
- C2 recognizes the Dart analyzer's `analysis_options.yaml` and the other
  default config names of PHPStan and Psalm (#76), and the default config files
  of Credo, Elvis, Luacheck, and HLint (#81).
- A4 no longer takes minutes on an instruction file full of `[` or `[](`
  (#85).

## [0.1.3] - 2026-11-22

One check fix. The rubric is still v0.1.0, but some monorepos may now get a
different level.

### Fixed

- F3 now finds Knip and NYC configuration inside workspace packages, not only at
  the repository root. Workspace packages come from `pnpm-workspace.yaml`
  `packages` or, without it, the root `package.json` `workspaces`. Before this,
  a pnpm monorepo with `web/app/knip.json` failed F3 (#64).

## [0.1.2] - 2026-11-21

One more scanner fix. The rubric is still v0.1.0, but some repositories may get
a different level.

### Fixed

- The scanner now skips files that the repository's `.gitignore` files or
  `.git/info/exclude` ignore, so a local scan matches what CI sees on a fresh
  checkout. Before this, something like a gitignored `.venv/` or a throwaway
  Python script could make C1 pass or C3 fail in a TypeScript repo. It reads
  the ignore files directly and never runs `git` (#57, #54).

## [0.1.1] - 2026-11-21

Two scanner fixes. The rubric is still v0.1.0, but some repositories may now
get a different level.

### Fixed

- F2 now counts a per-package test or lint step such as
  `pnpm --filter api test` or `npm test -w api`, as long as it names exactly
  one workspace package (#55).
- The scanner no longer reads nested repositories or linked git worktrees
  inside the target. Their files were being counted as part of the scanned
  repository (#54).

## [0.1.0] - 2026-11-20

The first public release of the deterministic, static harness-rating CLI.

### Added

- Scan Claude Code and `AGENTS.md` / Codex project harness configuration without
  executing repository code or following symbolic links.
- Report levels L0–L4 and a separate reference score, with evidence-backed
  checks for guides, computational sensors, enforcement, review, and timing.
- Provide terminal and deterministic JSON output, `--min-level` CI gating,
  `--explain`, and package-manager installation through npm.
- Validate the public rubric and generate its check and level documentation.
- Run CI on Node.js 24 and 26; add source-link monitoring, pre-commit checks,
  and a tag-based npm release workflow with OIDC provenance.

### Documentation

- Publish the specification, accepted-source rubric, validity protocol, and
  English and Korean project guides.
