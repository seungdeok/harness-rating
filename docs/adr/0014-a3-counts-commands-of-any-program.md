# ADR 0014: A3 also counts a build or test word as an argument of any program

- Status: Accepted
- Date: 2026-11-29
- Issue: #96

## Context

A3 passes when a line in a code block or code span of the instruction file starts with one of 24 listed programs (`npm`, `make`, `go`, `cargo`, `pytest`, ...) and contains a build or test word. A program outside the list never counts, the same fixed-list problem that [ADR 0012](0012-c1-c2-count-ci-commands.md) solved for C1 and C2.

Rating the most-starred repository per language (#21) found two repositories that document their commands in code and fail A3:

| Repository | Instruction file | Command |
| --- | --- | --- |
| ghostty-org/ghostty | `AGENTS.md` | `zig build test` |
| metabase/metabase | `AGENTS.md` | `./bin/mage project-tests` |

Other commands the list misses appear in instruction files in the sample: `php artisan test`, `flutter test`, `clj -X:dev:test`.

## Decision

A3 keeps the program list and gains a second rule. A code line also counts when, read as shell commands by the lexer F2 uses, one of its commands has an argument after the program that is `test`, `tests`, `build`, `check`, `lint`, `typecheck`, or `verify`, alone or joined to other words by `:`, `-`, or `_`. A leading `$ ` prompt is removed first.

The exclusions are those of ADR 0012: the role word must not be the program, an option, or a `$VARIABLE`; leading assignments and shell keywords are dropped; and programs that print text or handle files (`echo`, `cd`, `git`, and so on) do not count.

## Rationale

The rubric's source for A3 is the recommendation that the instruction file hold the commands the agent cannot guess. A command that names its build or test step as an argument is such a command whatever the program is called, and ecosystems keep these verbs as tools change. Using the ADR 0012 rule lets new tools count without a code change, and reuses its defenses: `echo build`, `git diff --check`, and a single word such as `` `build` `` in prose still do not count.

The word list is A3's existing one, not ADR 0012's, because A3 asks for build commands as well as test commands.

## Measurement

The 29 repositories from #21, against the F2 change in #95:

- ghostty-org/ghostty: A3 fail → pass; level L0 → L2.
- metabase/metabase: A3 fail → pass; level L0 → L4. A3 was the only L1 check it failed; it already passed every L2–L4 requirement.
- No other check or level changes.

## Consequences

- SPEC § Level checks, A3 row, links this ADR.
- `src/checks/guides.ts` implements it with the shared matcher and lexer in `src/checks/timing.ts`.
- Separately, D2 now reads `make` targets from `GNUmakefile`, `makefile`, and `Makefile`, and `just` targets from `justfile` and `Justfile`, the files C1 and C2 read. This is a consistency fix within ADR 0007, which names the tools, not the files.
