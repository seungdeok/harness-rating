import { describe, expect, test } from "vitest";
import { computationalChecks } from "../../src/checks/computational.ts";
import { detect } from "../../src/scan/detect.ts";
import { makeRepo } from "../support/temp-repo.ts";

function run(check: string, files: Record<string, string>) {
	const repo = makeRepo(files);
	const fn = computationalChecks[check];
	if (!fn) throw new Error(`no check ${check}`);
	return fn({ repo, agents: detect(repo), params: {} });
}

const pkg = (body: object) => JSON.stringify(body);

/** A workflow with one job whose steps run the given shell lines. */
const ci = (job: string, ...runs: string[]) => ({
	".github/workflows/ci.yml": `jobs:\n  ${job}:\n    runs-on: ubuntu-latest\n    steps:\n${runs
		.map((run) => `      - run: ${JSON.stringify(run)}\n`)
		.join("")}`,
});

describe("C1 test-suite", () => {
	test.each<[string, Record<string, string>]>([
		[
			"npm test script and *.test.ts",
			{
				"package.json": pkg({ scripts: { test: "vitest run" } }),
				"src/a.test.ts": "",
			},
		],
		["go.mod and *_test.go", { "go.mod": "module x", "x_test.go": "" }],
		...["MODULE.bazel", "WORKSPACE", "WORKSPACE.bazel"].map(
			(root): [string, Record<string, string>] => [
				`Bazel ${root} and tests/`,
				{ [root]: "", BUILD: "", "tests/a_test.py": "" },
			],
		),
		["pyproject and tests/", { "pyproject.toml": "", "tests/test_x.py": "" }],
		[
			"Makefile test target and test/",
			{ Makefile: "test:\n\t./run.sh\n", "test/run.sh": "" },
		],
		[
			"Rust inline #[test]",
			{
				"Cargo.toml": "[package]",
				"src/lib.rs": "#[cfg(test)]\nmod t { #[test] fn a() {} }",
			},
		],
		["Maven src/test", { "pom.xml": "", "src/test/java/ATest.java": "" }],
		[
			"Dart pubspec.yaml and test/",
			{ "pubspec.yaml": "name: x", "test/a_test.dart": "" },
		],
		...["phpunit.xml", "phpunit.xml.dist", "phpunit.dist.xml"].map(
			(config): [string, Record<string, string>] => [
				`PHPUnit ${config} and tests/`,
				{ [config]: "<phpunit/>", "tests/Unit/ATest.php": "" },
			],
		),
		[
			"SwiftPM Package.swift and Tests/",
			{ "Package.swift": "", "Tests/XTests/ATests.swift": "" },
		],
		[
			".NET x.sln and a *.UnitTests project",
			{ "x.sln": "", "X.UnitTests/ParserTests.cs": "" },
		],
		...["x.sln", "x.slnx", "x.csproj", "x.fsproj", "x.vbproj"].map(
			(project): [string, Record<string, string>] => [
				`.NET ${project} and a *.Tests project`,
				{ [project]: "", "X.Tests/ParserTests.cs": "" },
			],
		),
		[
			"Zig build.zig test step and inline test blocks",
			{
				"build.zig": 'const test_step = b.step("test", "Run unit tests");',
				"src/main.zig": 'test "parses" {\n    try expect(true);\n}\n',
			},
		],
		[
			"R DESCRIPTION and tests/testthat/",
			{
				DESCRIPTION: "Package: x",
				"tests/testthat/test-a.R": "",
			},
		],
	])("passes with %s", (_, files) => {
		expect(run("test-suite", files)).toEqual({ status: "pass" });
	});

	test("fails with build.zig that declares no test step", () => {
		expect(
			run("test-suite", {
				"build.zig": 'const run_step = b.step("run", "Run the app");',
				"src/main.zig": "test {\n}\n",
			}),
		).toMatchObject({
			status: "fail",
			detail: expect.stringMatching(/no test command/),
		});
	});

	test("does not treat a Zig identifier starting with test as a test block", () => {
		expect(
			run("test-suite", {
				"build.zig": 'b.step("test", "")',
				"src/main.zig": 'const testing = @import("std").testing;\n',
			}),
		).toEqual({ status: "fail", detail: "no test files found" });
	});

	test("does not treat a *.Testing project as tests", () => {
		expect(run("test-suite", { "x.sln": "", "Foo.Testing/A.cs": "" })).toEqual({
			status: "fail",
			detail: "no test files found",
		});
	});

	test("fails with a .NET project below the root", () => {
		expect(
			run("test-suite", {
				"src/x.sln": "",
				"src/X.Tests/ParserTests.cs": "",
			}),
		).toMatchObject({
			status: "fail",
			detail: expect.stringMatching(/no test command/),
		});
	});

	test("fails with test files but npm's placeholder test script", () => {
		expect(
			run("test-suite", {
				"package.json": pkg({
					scripts: { test: 'echo "Error: no test specified" && exit 1' },
				}),
				"a.test.js": "",
			}),
		).toMatchObject({
			status: "fail",
			detail: expect.stringMatching(/no test command/),
		});
	});

	test("ignores test files under a gitignored .venv", () => {
		expect(
			run("test-suite", {
				".gitignore": ".venv/\n",
				"package.json": pkg({ scripts: { test: "vitest" } }),
				".venv/lib/site-packages/x/test_x.py": "",
			}),
		).toEqual({ status: "fail", detail: "no test files found" });
	});

	test("fails with a test script but no test files", () => {
		expect(
			run("test-suite", {
				"package.json": pkg({ scripts: { test: "vitest" } }),
				"src/a.ts": "",
			}),
		).toEqual({ status: "fail", detail: "no test files found" });
	});

	test.each<[string, Record<string, string>]>([
		[
			"dotnet test with a project below the root",
			ci("build", "dotnet test --project src/X.Tests/X.Tests.csproj"),
		],
		["gradlew test", ci("build", "./gradlew test --stacktrace")],
		["docker build --target test", ci("build", "docker build . --target test")],
		[
			"a test:unit argument after an env assignment",
			ci("build", "CI=1 pnpm test:unit"),
		],
		[
			"a test command as an if condition",
			ci("build", "if npm test; then echo ok; fi"),
		],
	])("passes with a CI command: %s", (_, workflow) => {
		expect(run("test-suite", { ...workflow, "tests/test_a.py": "" })).toEqual({
			status: "pass",
		});
	});

	test.each<[string, string]>([
		["echo test", "echo test"],
		["cd tests", "cd tests && ./run.sh"],
		["mkdir test", "mkdir -p test"],
		["test as the program", "test -f x"],
		["a quoted test inside a commit message", 'git commit -m "add test"'],
		["test only as an option", "./run.sh --test"],
		["test after if", "if test -f x; then ./run.sh; fi"],
		[
			"a shell variable named for tests",
			'if [[ "$MODULES_TO_TEST" == "hive" ]]; then export A=1; fi',
		],
		["a variable after elif", 'elif [ "$HAS_TESTS" = "false" ]; then exit 0'],
		["a test command negated with !", "! test -d build"],
		[
			"a literal in a [ condition",
			'if [ "$SUITE" = "test" ]; then make build; fi',
		],
		[
			"a literal in a [[ condition",
			"if [[ $MODE == test ]]; then ./run.sh; fi",
		],
		["a directory test", "if [ -d tests ]; then ./run.sh; fi"],
		["the test builtin on a directory", "test -d tests && ./run.sh"],
		[
			"an unquoted workflow expression",
			"if [ ${{ inputs.run_tests }} = true ]; then ./run.sh; fi",
		],
		[
			"a for loop word list",
			'for suite in unit test; do ./run.sh "$suite"; done',
		],
	])("does not count %s as a CI test command", (_, line) => {
		expect(
			run("test-suite", { ...ci("build", line), "tests/test_a.py": "" }),
		).toMatchObject({
			status: "fail",
			detail: expect.stringMatching(/no test command/),
		});
	});

	test("names a CI job called test as a hint without passing", () => {
		expect(
			run("test-suite", {
				...ci("test", "./scripts/run-all.sh"),
				"tests/test_a.py": "",
			}),
		).toEqual({
			status: "fail",
			detail:
				'no test command (package.json test script, Makefile test target, a language test runner, or a CI test command); CI job or step "test" mentions test, but runs no recognized test command',
		});
	});

	test("ignores a disabled CI step", () => {
		expect(
			run("test-suite", {
				".github/workflows/ci.yml":
					"jobs:\n  build:\n    steps:\n      - if: false\n        run: ./gradlew test\n",
				"tests/test_a.py": "",
			}),
		).toMatchObject({ status: "fail" });
	});

	test("a malformed package.json declares no script", () => {
		expect(
			run("test-suite", { "package.json": "{", "a.test.js": "" }),
		).toMatchObject({
			status: "fail",
		});
	});
});

describe("C2 linter-config", () => {
	test.each<[string, Record<string, string>]>([
		["biome.json", { "biome.json": "{}" }],
		["eslint flat config", { "eslint.config.js": "" }],
		[
			"ruff in pyproject",
			{ "pyproject.toml": "[tool.ruff]\nline-length = 100" },
		],
		["golangci", { ".golangci.yml": "" }],
		...[
			"analysis_options.yaml",
			"phpstan.neon.dist",
			"phpstan.dist.neon",
			"psalm.xml",
			"psalm.xml.dist",
			".credo.exs",
			"config/.credo.exs",
			"elvis.config",
			".luacheckrc",
			".hlint.yaml",
		].map((config): [string, Record<string, string>] => [
			config,
			{ [config]: "" },
		]),
		["Cargo [lints]", { "Cargo.toml": "[lints.clippy]\nall = 'warn'" }],
		[
			"eslintConfig in package.json",
			{ "package.json": pkg({ eslintConfig: {} }) },
		],
		[
			"lint script",
			{ "package.json": pkg({ scripts: { lint: "biome check" } }) },
		],
	])("passes with %s", (_, files) => {
		expect(run("linter-config", files)).toEqual({ status: "pass" });
	});

	test.each<[string, Record<string, string>]>([
		["go vet in CI", ci("check", "go vet ./...")],
		[
			"cargo clippy in CI",
			ci("check", "cargo clippy --all-targets -- -D warnings"),
		],
		["make lint in CI", ci("check", "make lint")],
		["mix credo through a lint alias", ci("check", "mix lint")],
		["a Makefile lint target", { Makefile: "lint:\n\thlint src\n" }],
		["a justfile lint-all target", { justfile: "lint-all:\n  luacheck .\n" }],
	])("passes with %s", (_, files) => {
		expect(run("linter-config", files)).toEqual({ status: "pass" });
	});

	test.each<[string, string]>([
		["markdownlint", "npx markdownlint-cli2 lint '**/*.md'"],
		["a lint:md script", "npm run lint:md"],
		["a docs lint target", "make lint-docs"],
		["actionlint", "actionlint lint"],
		["commitlint", "npx commitlint lint --from HEAD~1"],
		["yamllint", "yamllint lint ."],
		["echo lint", "echo lint"],
		[
			"a shell variable named for lint",
			'if [ "$RUN_LINT" = 1 ]; then ./x.sh; fi',
		],
	])("does not count %s as a code linter", (_, line) => {
		expect(run("linter-config", ci("check", line))).toMatchObject({
			status: "fail",
		});
	});

	test("does not count a Makefile variable named lint", () => {
		expect(run("linter-config", { Makefile: "lint := off\n" })).toEqual({
			status: "fail",
			detail: "no linter configuration found",
		});
	});

	test("names a CI step called Lint as a hint without passing", () => {
		expect(
			run("linter-config", {
				".github/workflows/ci.yml":
					"jobs:\n  build:\n    steps:\n      - name: Lint\n        uses: some/lint-action@v1\n",
			}),
		).toEqual({
			status: "fail",
			detail:
				'no linter configuration found; CI job or step "Lint" mentions lint, but runs no recognized lint command',
		});
	});

	test("does not count a formatter-only config such as Laravel Pint", () => {
		expect(run("linter-config", { "pint.json": "{}" })).toEqual({
			status: "fail",
			detail: "no linter configuration found",
		});
	});

	test("fails without a linter", () => {
		expect(
			run("linter-config", {
				"package.json": pkg({ scripts: { test: "vitest" } }),
				"pyproject.toml": "[tool.pytest.ini_options]",
			}),
		).toEqual({ status: "fail", detail: "no linter configuration found" });
	});
});

describe("C3 type-check-config", () => {
	test.each<[string, Record<string, string>]>([
		[
			"TypeScript with tsconfig.json",
			{ "src/a.ts": "", "tsconfig.json": "{}" },
		],
		[
			"TypeScript with tsconfig.base.json",
			{ "src/a.tsx": "", "tsconfig.base.json": "{}" },
		],
		[
			"a monorepo with tsconfig only in a package",
			{ "packages/a/src/x.ts": "", "packages/a/tsconfig.json": "{}" },
		],
		[
			"Python with mypy in pyproject",
			{ "a.py": "", "pyproject.toml": "[tool.mypy]\nstrict = true" },
		],
		[
			"Python with pyrightconfig.json",
			{ "a.py": "", "pyrightconfig.json": "{}" },
		],
		[
			"TypeScript with gitignored Python scripts",
			{
				".gitignore": ".verify/\n",
				".verify/move.py": "",
				"api/src/a.ts": "",
				"api/tsconfig.json": "{}",
			},
		],
		[
			"TypeScript with a gitignored .venv",
			{
				".gitignore": ".venv/\n",
				".venv/lib/x.py": "",
				"src/a.ts": "",
				"tsconfig.json": "{}",
			},
		],
		["Go (compiler-checked)", { "main.go": "" }],
		["Rust (compiler-checked)", { "src/main.rs": "" }],
		[
			"Go plus Python scripts and no root Python manifest",
			{ "main.go": "", "scripts/gen.py": "" },
		],
		[
			"TypeScript with a tsconfig only under test/",
			{ "package.json": "{}", "src/a.ts": "", "test/tsconfig.json": "{}" },
		],
		[
			"Go in a directory whose name only ends in test",
			{ "latest/main.go": "" },
		],
		[
			"Swift sources with tests under Tests/",
			{ "Sources/X/a.swift": "", "Tests/XTests/a.swift": "" },
		],
		[
			"Python scripts with a manifest below the root",
			{ "main.go": "", "tools/pkg/pyproject.toml": "", "tools/pkg/a.py": "" },
		],
	])("passes with %s", (_, files) => {
		expect(run("type-check-config", files)).toEqual({ status: "pass" });
	});

	test.each<[string, Record<string, string>, string]>([
		[
			"TypeScript and a root package.json without tsconfig",
			{ "src/a.ts": "", "package.json": "{}" },
			"TypeScript without tsconfig.json",
		],
		[
			"Python without a type checker",
			{ "a.py": "", "pyproject.toml": "[tool.ruff]" },
			"Python without a mypy, pyright, or ty configuration",
		],
		[
			"Go plus a Python package at the root",
			{ "main.go": "", "requirements.txt": "", "scripts/gen.py": "" },
			"Python without a mypy, pyright, or ty configuration",
		],
		...["setup.py", "setup.cfg", "requirements.txt", "Pipfile"].map(
			(manifest): [string, Record<string, string>, string] => [
				`Python with ${manifest} and no type checker`,
				{ "a.py": "", [manifest]: "" },
				"Python without a mypy, pyright, or ty configuration",
			],
		),
	])("fails with %s", (_, files, detail) => {
		expect(run("type-check-config", files)).toEqual({ status: "fail", detail });
	});

	test.each<[string, Record<string, string>]>([
		["pure shell", { "install.sh": "#!/bin/sh", "README.md": "# x" }],
		["pure Markdown", { "README.md": "# x", "docs/guide.md": "" }],
		["plain JavaScript", { "index.js": "", "package.json": "{}" }],
		["TypeScript declarations only", { "types/index.d.ts": "" }],
		["Python scripts without a root manifest", { "scripts/a.py": "" }],
		[
			"TypeScript test fixtures without package.json or tsconfig",
			{ cloc: "#!/usr/bin/env perl", "tests/inputs/greeter.tsx": "" },
		],
		[
			"C plus Python scripts",
			{ "kernel/a.c": "", "scripts/checkpatch.py": "" },
		],
		...[
			"tests/inputs/hello.go",
			"spec/fixtures/grpc/target.go",
			"test/fixtures/a.rs",
			"__tests__/data/A.java",
			"testdata/x.zig",
			"Tests/XTests/a.swift",
			"fixture/a.kt",
			"examples/demo/main.swift",
		].map((fixture): [string, Record<string, string>] => [
			`a compiler-language file only under ${fixture.split("/")[0]}/`,
			{ "kong/init.lua": "", [fixture]: "" },
		]),
		[
			"Python files only under tests/ with a root manifest",
			{ "requirements.txt": "", "tests/inputs/a.py": "" },
		],
	])("is not applicable for %s", (_, files) => {
		expect(run("type-check-config", files)).toEqual({ status: "na" });
	});
});
