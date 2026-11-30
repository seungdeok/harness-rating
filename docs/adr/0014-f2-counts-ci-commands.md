# ADR 0014: F2 also counts test and lint commands of tools other than package managers

- Status: Accepted
- Date: 2026-11-29
- Issue: #95

## Context

SPEC defines F2 as "CI runs tests and lint", detected from "workflow files that run both". The implementation counts only `npm`, `pnpm`, `yarn`, or `bun` running a `test` or `lint` script defined in a `package.json`. `make test`, `cargo test`, `go test`, `zig build test`, and `gradlew lint` never count, so F2 passes only for JavaScript projects.

Of the 29 repositories from #21, F2 passes for three, all JavaScript. These run both checks in one workflow and fail:

| Repository | Workflow | Test command | Lint command |
| --- | --- | --- | --- |
| apache/spark | `build_and_test.yml` | `./build/mvn ... test`, `cargo test --workspace` | `./dev/run-tests --modules lint-js` |
| ghostty-org/ghostty | `test.yml` | `nix develop -c zig build test-lib-vt-schema` | `nix develop -c swiftlint lint --strict` |
| plausible/analytics | `node.yml` | `npm run test --prefix ./assets` | `npm run lint --prefix ./assets` |

[ADR 0012](0012-c1-c2-count-ci-commands.md) already counts the Spark and ghostty commands as evidence for C1 and C2. Plausible's scripts exist in `assets/package.json`, but F2 rejects `--prefix` because it changes which package runs.

## Decision

F2 keeps its package-script rule and gains two kinds of evidence. A workflow passes when its run steps, across jobs, supply both a test and a lint check from any of them:

- **Package-script rule (unchanged):** `npm`, `pnpm`, `yarn`, or `bun` runs a `test` or `lint` script that the selected `package.json` defines. npm's literal `--prefix <dir>` (or `--prefix=<dir>`) now selects `<dir>`, resolved like `working-directory`; the directory must hold a `package.json`, because npm does not search upward from an explicit prefix. A second `--prefix`, a workspace selector together with `--prefix`, a missing value, or a `--prefix` after `--` is not resolved.
- **Other tools:** a command whose program is not `npm`, `pnpm`, `yarn`, `bun`, or `npx` counts under the ADR 0012 rule: a role word as an argument after the program, with the same exclusions (`echo` and similar programs, shell keywords, `$VARIABLES`, options, and for lint, linters of docs, YAML, workflows, commits, spelling, or links).
- `NAME=value` assignments, unquoted `${{ ... }}` expressions, and leading shell keywords are dropped before either rule reads the program, so `CI=1 npm test` and `if ...; then npm test; fi` are judged as `npm test`.

## Rationale

The rubric's source for F2 is the recommendation to run the checks in CI, whatever tool runs them. ADR 0012 already accepts a role word in a CI command as evidence that the check runs, and F2 reads the same workflows. Using one rule for both keeps a workflow line from passing C1 while F2 ignores it.

Package managers keep the stricter rule. Their arguments name scripts, and F2 already checks that the script exists, follows workspace selectors, and refuses selections it cannot resolve. Applying the role-word rule to them would pass `npm install test lint` and `npx test`, which F2's tests reject today.

## Measurement

The 29 repositories from #21, against v0.1.4:

- F2 changes from fail to pass for apache/spark, ghostty-org/ghostty, and plausible/analytics, through the commands in the table above.
- No other check or level changes. All three stay at L0: Spark and ghostty fail A3, and Plausible has no agent instruction file.

## Consequences

- SPEC § Level checks, F2 row, links this ADR.
- `src/checks/timing.ts` implements it; the ADR 0012 matcher moves there so that C1, C2, and F2 share it.
- `docs/checks/timing.md` describes the new evidence.
- Only GitHub Actions is read, the same boundary as ADR 0012.
