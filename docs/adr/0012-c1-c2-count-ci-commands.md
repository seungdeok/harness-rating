# ADR 0012: C1 and C2 also pass on a test or lint command that CI runs

- Status: Accepted
- Date: 2026-11-29
- Issue: #90

## Context

C1 recognizes a test command, and C2 a linter, only through fixed lists of file names in `src/checks/computational.ts`. Each new ecosystem or tool needs another entry. Rating the most-starred repository per language (#21) has needed five such fixes so far (#75, #76, #81, #82, #84; ten repository results in total), and tools keep appearing.

Some repositories have no file the lists could name at all. They run tests from a subdirectory or through a tool that needs no config file:

| Repository | Check | Result today | What CI runs |
| --- | --- | --- | --- |
| 2dust/v2rayN | C1 | fail | `dotnet test --project v2rayN/ServiceLib.Tests/...` |
| 2dust/v2rayNG | C1 | fail | `./gradlew test --stacktrace` |
| AlDanial/cloc | C1 | fail | `docker build . --target test` |
| NixOS/nixpkgs | C1 | fail | `npm test` |

A command that CI runs is evidence that does not depend on the tool's name. [ADR 0007](0007-d2-check-scripts.md) rejects keyword matching for D2, because `echo test` contains a keyword without running anything. This ADR has to keep that out too.

## Decision

C1's test-command step and C2 each gain a second kind of evidence. The file lists stay as they are.

- **Where commands come from:** `run` steps of GitHub Actions workflows (`.github/workflows/*.yml` and `*.yaml`), parsed as F2 already does.
- **What counts as a command:** each run step is split on newlines, `&&`, `||`, `;`, and `|`, with comments and leading `NAME=value` assignments removed. A command counts when one of its arguments after the program (not an option starting with `-`) is a role word:
  - C1: `test` or `tests`, alone or joined to other words by `:`, `-`, or `_` (`test:unit`, `integration-test`).
  - C2: `lint`, `linter`, `linters`, `vet`, or `clippy`, with the same joining.
- **What does not count:**
  - A role word as the program itself, or a command whose program prints text or handles files: `echo`, `printf`, `cat`, `cd`, `ls`, `mkdir`, `rm`, `cp`, `mv`, `touch`, `chmod`, `grep`, or `git`. So `cd tests` and `mkdir test` do not count.
  - A role word in a job or step name. Names are only hints (below).
  - For C2, a command that lints non-code content: its text names markdown (`md`), docs, YAML, GitHub Actions workflows (`actionlint`), commit messages, spelling (`typos`), or links.
- **Task runners:** C2 also counts a target named `lint` (or `lint-*`, `lint:*`, `lint_*`) defined in the root `Makefile` or `justfile`, as C1 already counts a `test` target.
- **Hints:** when C1 or C2 fails, the detail names a workflow job or step whose name contains a role word, for example `CI job "test" found, but no recognized test command`. A hint never passes the check.
- **The file lists:** new file names are added only when a repository that runs its tests or linter has no command evidence, as with coolify (PHPUnit without a CI test step).

## Rationale

The rubric's source for C1 and C2 is the recommendation to give the agent checks it can run itself (Anthropic; Böckeler: computational sensors). A command that the repository's own CI runs is such a check, whatever the tool is called. Reading the command's arguments rather than file names lets new tools count without a code change, because ecosystems keep the `test` and `lint` verbs even when the tools change (`dotnet test`, `gradlew test`, `zig build test`, `bazel test`, `go vet`, `cargo clippy`).

This stays within ADR 0007. The role word has to be an argument of a program that runs, and programs that only print text or handle files are excluded, so `echo test` and `cd tests` still do not count. Job and step names are labels people write, not commands, so they are only hints.

A looser rule that also counted job and step names was measured and rejected. It covered more of the sample, but on elixir-lang/elixir it passed C2 through CodeQL's `Analyze` job and a markdownlint job, neither of which lints code.

## Measurement

The 29 repositories from #21 rated with the rule above, against `main` at 81332dc:

- C1 changes from fail to pass for 2dust/v2rayN, 2dust/v2rayNG, AlDanial/cloc, and NixOS/nixpkgs.
- No repository changes from pass to fail, because the file lists still count.
- Of the ten results fixed by extending file lists, five also have command evidence: Kong/kong C2, plausible/analytics C2, ghostty-org/ghostty C1, and flutter/flutter C1 from CI run steps, and jgm/pandoc C2 from its `Makefile` `lint` target. The other five (emqx/emqx C2, flutter/flutter C2, tidyverse/ggplot2 C1, tensorflow/tensorflow C1, coollabsio/coolify C1) run their checks through a GitHub Action (`uses:`), a target with another name, or no CI step, and keep passing through the lists.

## Consequences

- SPEC § Level checks: the C1 and C2 Detection cells add "or a test (lint) command run by a GitHub Actions workflow" and link this ADR.
- `src/checks/computational.ts` reads workflow run steps through `workflowRuns` in `src/checks/timing.ts`, which reuses F2's workflow parsing and shell lexer. Disabled jobs and steps (`if: false`) do not count.
- The C1 fail detail now also lists "a CI test command" among the accepted commands.
- Only GitHub Actions is read. Other CI systems (GitLab CI, Buildkite, LUCI for golang/go) are not, the same boundary as F2 and F4.
