# ADR 0015: A3 also counts a build or test word as an argument of any program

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

The exclusions are those of ADR 0012: the role word must not be the program, an option, or a `$VARIABLE`; assignments, workflow expressions, and leading shell keywords are dropped; and programs that print text, handle files, or test a condition (`echo`, `cd`, `git`, `[`, `test`, and so on) do not count. Two more limits keep non-commands out:

- The first word must look like a program name or path (letters, digits, `.`, `_`, `+`, `-`, `/`). Tree glyphs (`├──`), list bullets (`-`), comment markers (`//`, `<!--`), options, and `key:` do not.
- In a fenced block, the rule applies only when the info string is empty or names a shell (`sh`, `bash`, `zsh`, `fish`, `shell`, `console`, `shell-session`, `terminal`, `cmd`, `bat`, `powershell`, `pwsh`, `ps1`). Code spans always qualify. A `ts` or `python` fence holds source code, where `import { test } from "vitest"` is not a command.

D2 also changes. [ADR 0007](0007-d2-check-scripts.md) resolves `make` targets in the root `Makefile` and `just` targets in the root `justfile`. This ADR extends that to the files C1 and C2 read. For `make`, D2 reads the first of `GNUmakefile`, `makefile`, and `Makefile` that exists, the order GNU make uses. For `just`, it reads `justfile` or `Justfile`; just refuses to run when both exist.

## Rationale

The rubric's source for A3 is the recommendation that the instruction file hold the commands the agent cannot guess. A command that names its build or test step as an argument is such a command whatever the program is called, and ecosystems keep these verbs as tools change. Using the ADR 0012 rule lets new tools count without a code change, and reuses its defenses: `echo build`, `git diff --check`, and a single word such as `` `build` `` in prose still do not count.

The word list is A3's existing one, not ADR 0012's, because A3 asks for build commands as well as test commands.

## Measurement

The 29 repositories from #21, against the F2 change in #95:

Every line in the 29 instruction files that the new rule counts and the program list does not was also listed and read. All but three are commands: `zig build test`, `php artisan test`, `flutter test`, `make test_ex_unit` (the old word match needs `test` as a whole word), `./bin/mage project-tests`, and `bin/test`. The three exceptions are prose phrases in coolify's code spans, such as `` `filament 4 test resource table` ``. They change nothing, because coolify already passes through `php artisan test`.

Results:

- ghostty-org/ghostty: A3 fail → pass; level L0 → L2.
- metabase/metabase: A3 fail → pass; level L0 → L4. A3 was the only L1 check it failed; it already passed every L2–L4 requirement.
- No other check or level changes.

## Consequences

- SPEC § Level checks, A3 row, links this ADR.
- `src/checks/guides.ts` implements it with the shared matcher and lexer in `src/checks/timing.ts`.
- `src/checks/enforcement.ts` implements the D2 file names.
- Known limit: a prose phrase in a code span, or source code in an unlabeled fence (`let build = 1`), can still count when its second word is a role word. Labeling the fence with its language avoids the second case.
