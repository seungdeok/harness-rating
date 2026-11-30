# ADR 0013: Files under test and sample directories do not make a language present for C3

- Status: Accepted
- Date: 2026-11-29
- Issue: #94

## Context

[ADR 0011](0011-typescript-counts-with-a-package-json-or-tsconfig.md) passes C3 when any file at any depth has a compiler-checked extension. Rating the most-starred repository per language (#21) found two repositories that pass C3 only because of test inputs:

| Repository | Project language | Compiler-checked files | Where they are |
| --- | --- | --: | --- |
| AlDanial/cloc | Perl | 44 (Go, Java, C#, Swift, Haskell, Zig, ...) | all under `tests/` |
| Kong/kong | Lua | 12 (Go, Rust) | all under `spec/fixtures/` |

cloc's files are inputs for its line counter, and Kong's are sample plugins and gRPC targets for its integration tests. Neither repository is written in those languages, and Perl and Lua are not type-checkable, so C3 should not apply. ADR 0011 left this question to a later issue.

## Decision

This replaces ADR 0011. One rule is added; the rest restates ADR 0011:

- **Which files count:** files under a directory named `test`, `tests`, `Test`, `Tests`, `__tests__`, `spec`, `fixture`, `fixtures`, `testdata`, `example`, or `examples`, at any depth, do not make a language present. A `tsconfig*.json` anywhere still counts as TypeScript configuration.
- **Gradually typed, checker configured separately:** TypeScript (`.ts`, `.tsx`, `.mts`, `.cts`; not `.d.ts` alone) counts only when the repository root has a `package.json` or the repository has a `tsconfig*.json` at any depth; it then needs a `tsconfig*.json` at any depth. Python (`.py`, `.pyi`) counts only when the repository root has a Python manifest (`pyproject.toml`, `setup.py`, `setup.cfg`, `requirements.txt`, or `Pipfile`) or a Python type checker configuration; it then needs mypy, pyright, basedpyright, or ty configuration.
- **Compiler-checked:** Go, Rust, Java, Kotlin, Scala, C#, F#, Swift, Haskell, Dart, Elm, PureScript, Crystal, Nim, and Zig pass without extra config.
- **Not applicable:** a repository with none of the above outside test and sample directories, including plain JavaScript, shell, Ruby, PHP, documentation-only repositories, repositories whose only Python files have no root manifest, and repositories whose only TypeScript files have neither a root `package.json` nor a `tsconfig*.json`.
- With several languages, every gradually typed language that counts must have its checker configured.

## Rationale

SPEC says C3 "passes for compiler-checked languages", following Böckeler's note that "a codebase written in a strongly typed language naturally has type-checking as a sensor". A repository is written in the languages of its product code, not of the inputs its tests feed in. ADR 0010 and ADR 0011 already stopped counting Python and TypeScript files that the repository's tooling does not treat as its own; this applies the same idea to every language through file location, which needs no per-language list.

The directory names are the ones test frameworks and language conventions use (`tests/` in Python and Rust, `spec/` in RSpec and busted, `__tests__/` in Jest, `testdata/` in Go, `Tests/` in SwiftPM, `examples/` in Cargo). A real project keeps its product code outside them, so it still counts: measured below, every other repository keeps each of its languages.

## Measurement

The 29 repositories from #21, against v0.1.4:

- AlDanial/cloc and Kong/kong change from pass to not applicable. Both stay at L0, because neither has an agent instruction file.
- No other check or level changes in any repository.

## Consequences

- ADR 0011 is superseded by this ADR.
- SPEC § Level checks, C3 row, links this ADR.
- `src/checks/computational.ts` implements it.
- A repository whose only type-checkable code is in a package named like a sample directory, such as `packages/spec/`, becomes not applicable. None of the 29 repositories is laid out this way; a monorepo with such a package almost always has other packages that still count.
- A repository whose only TypeScript or Python is test code, such as a JavaScript library with TypeScript type tests under `test/`, becomes not applicable instead of being asked for a type checker.
