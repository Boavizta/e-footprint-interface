const assert = require("node:assert/strict");
const Module = require("node:module");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");

const workspaceRoot = path.resolve(__dirname, "../../..");
const interfaceRoot = path.join(workspaceRoot, "e-footprint-interface");
const calls = [];
const errors = [];
const debugRuns = [];
const openedFiles = [];
const poetryCalls = [];
let startResult = true;
let debuggerAvailable = true;
let poetryError;
// A second open folder, and the interpreter selected in VS Code for it (none: no Python extension).
let otherFolder;
let selectedPython;
let handler;
let contentProvider;

function fileUri(filePath) {
  return {
    scheme: "file",
    fsPath: filePath,
    with(changes) { return { ...this, ...changes }; },
  };
}

const vscode = {
  Uri: { file: fileUri },
  Range: class Range {
    constructor(startLine, startColumn, endLine, endColumn) {
      Object.assign(this, { startLine, startColumn, endLine, endColumn });
    }
  },
  workspace: {
    isTrusted: true,
    getConfiguration() { return { get: (_key, fallback) => fallback }; },
    getWorkspaceFolder(uri) {
      if (otherFolder && uri.fsPath.startsWith(`${otherFolder}${path.sep}`)) return { uri: fileUri(otherFolder) };
      return uri.fsPath.startsWith(`${interfaceRoot}${path.sep}`) ? { uri: fileUri(interfaceRoot) } : undefined;
    },
    workspaceFolders: [{ uri: fileUri(interfaceRoot) }],
    registerTextDocumentContentProvider(scheme, provider) {
      assert.equal(scheme, "plan-main");
      contentProvider = provider;
      return { dispose() {} };
    },
  },
  window: {
    async showTextDocument(...args) { openedFiles.push(args); },
    registerUriHandler(value) { handler = value; return { dispose() {} }; },
    showErrorMessage(message) { errors.push(message); },
  },
  commands: {
    async executeCommand(...args) { calls.push(args); },
  },
  extensions: {
    getExtension(id) {
      if (id !== "ms-python.python") return debuggerAvailable ? { async activate() {} } : undefined;
      if (selectedPython === undefined) return undefined;
      return {
        async activate() {},
        exports: { environments: {
          getActiveEnvironmentPath(resource) { return { id: resource.fsPath, path: selectedPython }; },
          // An environment VS Code cannot resolve (none selected, or one since removed) is undefined.
          async resolveEnvironment(environment) {
            return environment.path ? { executable: { uri: fileUri(environment.path) } } : undefined;
          },
        } },
      };
    },
  },
  debug: {
    async startDebugging(folder, configuration) {
      debugRuns.push({ folder, configuration });
      return startResult;
    },
  },
};

const originalLoad = Module._load;
const childProcess = require("node:child_process");
const { promisify } = require("node:util");
function execFile(command, args, options, callback) {
  if (typeof options === "function") { callback = options; options = undefined; }
  if (path.basename(command) !== "poetry") return childProcess.execFile(command, args, options, callback);
  poetryCalls.push({ args, options });
  callback(poetryError, "/virtualenv/bin/python\n", "");
}
execFile[promisify.custom] = (...args) => new Promise((resolve, reject) => {
  execFile(...args, (error, stdout, stderr) => error ? reject(error) : resolve({ stdout, stderr }));
});
Module._load = function load(request, ...args) {
  if (request === "node:child_process") return {
    ...childProcess,
    execFile,
  };
  return request === "vscode" ? vscode : originalLoad.call(this, request, ...args);
};
const extension = require("./extension.js");
Module._load = originalLoad;
extension.activate({ subscriptions: [] });

async function openDiff(filePath, line, base) {
  calls.length = 0;
  errors.length = 0;
  const query = new URLSearchParams({ path: filePath });
  if (line) query.set("line", String(line));
  if (base) query.set("base", base);
  await handler.handleUri({ path: "/diff", query: query.toString() });
}

test("tracked interface file opens its main revision against the working copy", async () => {
  const filePath = path.join(workspaceRoot, "e-footprint-interface/model_builder/domain/object_factory.py");
  await openDiff(filePath, 17);
  assert.deepEqual(errors, []);
  assert.equal(calls.length, 1);
  const [command, left, right, , options] = calls[0];
  assert.equal(command, "vscode.diff");
  assert.equal(left.scheme, "plan-main");
  assert.deepEqual(JSON.parse(left.query), {
    repoRoot: interfaceRoot,
    relativePath: "model_builder/domain/object_factory.py",
    ref: "main",
  });
  assert.match(await contentProvider.provideTextDocumentContent(left), /Domain object factory/);
  assert.equal(right.fsPath, filePath);
  assert.equal(options.selection.startLine, 16);
});

test("tracked library file works while only the interface repository is open", async () => {
  const filePath = path.join(workspaceRoot, "e-footprint/efootprint/abstract_modeling_classes/modeling_object.py");
  await openDiff(filePath);
  assert.deepEqual(errors, []);
  assert.equal(calls[0][1].scheme, "plan-main");
  assert.equal(JSON.parse(calls[0][1].query).repoRoot, path.join(workspaceRoot, "e-footprint"));
  assert.match(await contentProvider.provideTextDocumentContent(calls[0][1]), /ModelingObject/);
  assert.equal(calls[0][2].fsPath, filePath);
});

test("a link that names a commit opens the file as that commit held it against the working copy", async () => {
  const filePath = path.join(interfaceRoot, "model_builder/domain/object_factory.py");
  const head = (await promisify(childProcess.execFile)("git", ["-C", interfaceRoot, "rev-parse", "HEAD"])).stdout.trim();
  await openDiff(filePath, undefined, head);
  assert.deepEqual(errors, []);
  const [, left, right, title] = calls[0];
  assert.equal(JSON.parse(left.query).ref, head);
  assert.match(await contentProvider.provideTextDocumentContent(left), /Domain object factory/);
  assert.equal(right.fsPath, filePath);
  assert.equal(title, `object_factory.py (${head.slice(0, 8)} ↔ working tree)`);

  await openDiff(filePath, undefined, "0000000");
  assert.deepEqual(errors, ["Plan review links: e-footprint-interface holds no commit 0000000."]);
  await openDiff(filePath, undefined, "main~1");
  assert.deepEqual(errors, ["Plan review links: The link names no commit to compare with."]);
});

test("new file is compared with empty content", async () => {
  const directory = await fs.mkdtemp(path.join(__dirname, ".review-links-test-"));
  try {
    const filePath = path.join(directory, "new.js");
    await fs.writeFile(filePath, "// new file\n");
    await openDiff(filePath);
    assert.deepEqual(errors, []);
    assert.equal(await contentProvider.provideTextDocumentContent(calls[0][1]), "");
  } finally { await fs.rm(directory, { recursive: true }); }
});

test("a commit link naming a file opens that file alone, as the commit changed it, at the line", async () => {
  const repoRoot = await fs.mkdtemp(path.join(os.tmpdir(), "review-links-commit-"));
  const run = (...args) => promisify(childProcess.execFile)("git", ["-C", repoRoot, "-c", "user.name=t", "-c", "user.email=t@t", ...args]);
  const folders = vscode.workspace.workspaceFolders;
  try {
    await run("init", "-q");
    await fs.writeFile(path.join(repoRoot, "a.txt"), "one\n");
    await run("add", ".");
    await run("commit", "-qm", "first");
    await fs.writeFile(path.join(repoRoot, "a.txt"), "one\ntwo\n");
    await fs.writeFile(path.join(repoRoot, "b.txt"), "new\n");
    await run("add", ".");
    await run("commit", "-qm", "second");
    const sha = (await run("rev-parse", "HEAD")).stdout.trim();
    vscode.workspace.workspaceFolders = [{ uri: fileUri(repoRoot) }];
    const open = async (query) => { calls.length = 0; errors.length = 0; await handler.handleUri({ path: "/commit", query }); };

    await open(`sha=${sha}&file=a.txt&line=2`);
    assert.deepEqual(errors, []);
    const [command, left, right, title, options] = calls[0];
    assert.equal(command, "vscode.diff");
    assert.equal(await contentProvider.provideTextDocumentContent(left), "one\n");
    assert.equal(await contentProvider.provideTextDocumentContent(right), "one\ntwo\n");
    assert.equal(title, `a.txt · ${sha.slice(0, 8)}`);
    assert.equal(options.selection.startLine, 1);

    await open(`sha=${sha}&file=b.txt`);
    assert.equal(await contentProvider.provideTextDocumentContent(calls[0][1]), "");
    assert.equal(calls[0][4], undefined);

    await open(`sha=${sha}&file=c.txt`);
    assert.deepEqual(errors, [`Plan review links: The commit ${sha} did not change c.txt.`]);

    await open(`sha=${sha}`);
    assert.equal(calls[0][0], "vscode.changes");
    assert.equal(calls[0][2].length, 2);
  } finally {
    vscode.workspace.workspaceFolders = folders;
    await fs.rm(repoRoot, { recursive: true });
  }
});

test("paths outside the open workspace are rejected", async () => {
  // A repository of its own, outside the workspace and not one of the two sibling checkouts.
  const directory = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "review-links-test-")));
  try {
    await promisify(childProcess.execFile)("git", ["-C", directory, "init", "-q"]);
    await fs.writeFile(path.join(directory, "AGENTS.md"), "elsewhere\n");
    await openDiff(path.join(directory, "AGENTS.md"));
    assert.equal(calls.length, 0);
    assert.match(errors[0], /Open e-footprint-interface/);
  } finally { await fs.rm(directory, { recursive: true }); }
});

async function debugPytest(overrides = {}) {
  debugRuns.length = 0;
  openedFiles.length = 0;
  poetryCalls.length = 0;
  errors.length = 0;
  const query = new URLSearchParams({
    path: path.join(interfaceRoot, "tests/unit_tests/adapters/views/test_views_deletion.py"),
    test: "test_recurrent_need_deletion_rerenders_its_edge_usage_journey_card",
    line: "85",
    ...overrides,
  });
  await handler.handleUri({ path: "/debug-pytest", query: query.toString() });
}

test("pytest link launches the exact reproduction in its Poetry environment with tracebacks visible", async () => {
  await debugPytest();
  assert.deepEqual(errors, []);
  assert.equal(debugRuns.length, 1);
  const { configuration: config } = debugRuns[0];
  assert.equal(config.type, "debugpy");
  assert.equal(config.module, "pytest");
  assert.equal(config.python, "/virtualenv/bin/python");
  assert.equal(config.cwd, interfaceRoot);
  assert.deepEqual(poetryCalls[0].args, ["env", "info", "--executable"]);
  assert.equal(poetryCalls[0].options.cwd, interfaceRoot);
  assert.ok(config.args.includes("--runxfail"));
  assert.deepEqual(config.args.slice(0, 3), ["--runxfail", "-p", "no:cov"]);
  assert.ok(config.args.includes("tests/unit_tests/adapters/views/test_views_deletion.py::test_recurrent_need_deletion_rerenders_its_edge_usage_journey_card"));
  assert.deepEqual(config.env, { RAISE_EXCEPTIONS: "1", PYTEST_ADDOPTS: "", COMPREHENSION_STORIES: "off" });
  assert.equal(config.console, "integratedTerminal");
  assert.equal(config.redirectOutput, true);
  assert.equal(config.justMyCode, false);
  assert.equal(config.stopOnEntry, false);
  assert.equal(openedFiles[0][1].selection.startLine, 84);
});

test("a repository with no pyproject.toml runs on the interpreter selected in VS Code, and says what is missing", async () => {
  const repoRoot = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "review-links-test-")));
  const filePath = path.join(repoRoot, "tests/test_sample.py");
  otherFolder = repoRoot;
  try {
    await promisify(childProcess.execFile)("git", ["-C", repoRoot, "init", "-q"]);
    await fs.mkdir(path.dirname(filePath));
    await fs.writeFile(filePath, "def test_sample():\n    assert True\n");

    selectedPython = "/selected/bin/python";
    await debugPytest({ path: filePath, test: "test_sample", line: "1" });
    assert.deepEqual(errors, []);
    assert.equal(poetryCalls.length, 0);
    assert.equal(debugRuns[0].configuration.python, "/selected/bin/python");
    assert.equal(debugRuns[0].configuration.cwd, repoRoot);
    assert.equal(debugRuns[0].configuration.args.at(-1), "tests/test_sample.py::test_sample");

    selectedPython = "";
    await debugPytest({ path: filePath, test: "test_sample", line: "1" });
    assert.equal(debugRuns.length, 0);
    assert.match(errors[0], /no pyproject\.toml.*Python: Select Interpreter/);

    selectedPython = undefined;
    await debugPytest({ path: filePath, test: "test_sample", line: "1" });
    assert.equal(debugRuns.length, 0);
    assert.match(errors[0], /no pyproject\.toml.*install the Python extension/);
  } finally {
    otherFolder = undefined;
    selectedPython = undefined;
    await fs.rm(repoRoot, { recursive: true });
  }
});

test("browser reproduction launches headed with the documented server URL", async () => {
  await debugPytest({
    path: path.join(interfaceRoot, "tests/e2e/objects/test_jobs.py"),
    test: "TestJobs::test_deleting_nested_and_top_level_cards_logs_no_console_error",
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(debugRuns[0].configuration.args.slice(-3), ["--base-url", "http://localhost:8000", "--headed"]);
});

async function debugTestAt(file, find, offset = 0) {
  debugRuns.length = 0;
  errors.length = 0;
  const filePath = path.join(interfaceRoot, file);
  const query = new URLSearchParams({ path: filePath });
  if (find) {
    const lines = (await fs.readFile(filePath, "utf8")).split("\n");
    query.set("line", String(lines.findIndex((text) => text.includes(find)) + 1 + offset));
  }
  await handler.handleUri({ path: "/debug-test", query: query.toString() });
}

test("a line of a pytest file runs the test it is in, with its class, through the same launcher", async () => {
  await debugTestAt("tests/unit_tests/adapters/views/test_views_deletion.py", "def test_recurrent_need_deletion_rerenders_its_edge_usage_journey_card", 2);
  assert.deepEqual(errors, []);
  assert.equal(debugRuns[0].configuration.type, "debugpy");
  assert.deepEqual(debugRuns[0].configuration.env, { RAISE_EXCEPTIONS: "1", PYTEST_ADDOPTS: "", COMPREHENSION_STORIES: "off" });
  assert.ok(debugRuns[0].configuration.args.includes("tests/unit_tests/adapters/views/test_views_deletion.py::test_recurrent_need_deletion_rerenders_its_edge_usage_journey_card"));

  await debugTestAt("tests/e2e/objects/test_jobs.py", "def test_deleting_nested_and_top_level_cards_logs_no_console_error");
  assert.deepEqual(errors, []);
  assert.deepEqual(debugRuns[0].configuration.args.slice(-4), [
    "tests/e2e/objects/test_jobs.py::TestJobs::test_deleting_nested_and_top_level_cards_logs_no_console_error",
    "--base-url", "http://localhost:8000", "--headed",
  ]);
});

test("a pytest file linked with no line runs whole, and a Python file outside tests/ does not run", async () => {
  await debugTestAt("tests/unit_tests/adapters/views/test_views_deletion.py");
  assert.deepEqual(errors, []);
  assert.equal(debugRuns[0].configuration.args.at(-1), "tests/unit_tests/adapters/views/test_views_deletion.py");

  await debugTestAt("model_builder/urls.py", "urlpatterns");
  assert.equal(debugRuns.length, 0);
  assert.match(errors[0], /Python test file under tests/);
});

test("links cannot launch a non-test file or a test outside the allowed workspace", async () => {
  for (const file of ["model_builder/views.py", "../e-footprint-interface-worktree/tests/e2e/objects/test_jobs.py"]) {
    await debugPytest({ path: path.resolve(interfaceRoot, file) });
    assert.equal(debugRuns.length, 0);
    assert.equal(errors.length, 1);
  }
  await debugPytest({ test: "--some-option" });
  assert.equal(debugRuns.length, 0);
  assert.match(errors[0], /pytest test id/);
});

test("untrusted workspaces do not execute Poetry or start tests", async () => {
  vscode.workspace.isTrusted = false;
  try {
    await debugPytest();
    assert.equal(poetryCalls.length, 0);
    assert.equal(debugRuns.length, 0);
    assert.match(errors[0], /Trust the workspace/);
  } finally { vscode.workspace.isTrusted = true; }
});

test("missing debugger, Poetry failures and refused debug launches give actionable errors", async () => {
  debuggerAvailable = false;
  try {
    await debugPytest();
    assert.match(errors[0], /Install the Python Debugger/);
    assert.equal(debugRuns.length, 0);
  } finally { debuggerAvailable = true; }
  poetryError = new Error("Poetry environment unavailable");
  try {
    await debugPytest();
    assert.match(errors[0], /Poetry environment unavailable/);
    assert.equal(debugRuns.length, 0);
  } finally { poetryError = undefined; }
  startResult = false;
  try {
    await debugPytest();
    assert.match(errors[0], /could not start the Python debugger/);
  } finally { startResult = true; }
});
