import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { test } from "node:test";

// The dx command as a user runs it, against a dx home and projects folder of its own.
// autoConnectAi: false keeps the first-run setup away from this computer's AI tools.
const home = fs.mkdtempSync(path.join(os.tmpdir(), "dx-cli-home-"));
const root = fs.mkdtempSync(path.join(os.tmpdir(), "dx-cli-projects-"));
fs.writeFileSync(path.join(home, "config.json"), JSON.stringify({ projectsRoots: [root], editor: "code", autoConnectAi: false, localDomainsPort: 0 }));
const bin = fileURLToPath(new URL("../index.js", import.meta.url));
const env: NodeJS.ProcessEnv = { ...process.env, DX_HOME: home, NO_COLOR: "1" };

function dx(...args: string[]): { code: number; out: string; err: string } {
  const r = spawnSync(process.execPath, [bin, ...args], { env, encoding: "utf8", cwd: root, timeout: 120_000 });
  return { code: r.status ?? -1, out: r.stdout, err: r.stderr };
}

const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=Test", "-c", "user.email=test@example.com", "-c", "init.defaultBranch=main", ...args], { cwd, stdio: "pipe" });

function project(name: string, files: Record<string, string> = {}): string {
  const dir = path.join(root, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name, scripts: { dev: "vite" } }));
  for (const [f, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), content);
  git(dir, "init", "-q");
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "first");
  return dir;
}

const todo = project("todo-app", { ".env.example": "API_URL=\nPORT=5173\n", ".gitignore": ".env\n" });
project("shop-website");

test("--version and help", () => {
  const pkg = JSON.parse(fs.readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string };
  assert.equal(dx("--version").out.trim(), pkg.version);
  const help = dx("help");
  assert.equal(help.code, 0);
  for (const name of ["go", "clone", "resume", "status", "env", "https", "deps", "doctor", "assay", "traffic", "db"]) assert.match(help.out, new RegExp(`^  ${name} `, "m"), name);
  // The checks that moved to Assay have no command of dx's own any more.
  for (const name of ["test", "visual", "attack", "try"]) assert.doesNotMatch(help.out, new RegExp(`^  ${name} `, "m"), name);
  assert.match(dx("help", "clone").out, /dx clone <git URL or owner\/repo>/);
});

test("an unknown command and a bad option exit with an error", () => {
  const unknown = dx("nope");
  assert.equal(unknown.code, 1);
  assert.match(unknown.err, /Unknown command: nope/);
  const bad = dx("clean", "--days", "soon");
  assert.equal(bad.code, 2);
  assert.match(bad.err, /--days must be a whole number/);
});

test("projects lists what's in the projects folder", () => {
  const r = dx("projects", "--json");
  assert.equal(r.code, 0, r.err);
  const names = (JSON.parse(r.out) as { name: string }[]).map((p) => p.name).sort();
  assert.deepEqual(names, ["shop-website", "todo-app"]);
});

test("the journal: log writes a line, and reads it back", () => {
  assert.equal(dx("log", "Fixed the cart total in todo-app").code, 0);
  assert.match(dx("log").out, /Fixed the cart total in todo-app/);
});

test("resume keeps a note for next time", () => {
  assert.equal(dx("resume", "todo-app", "--note", "Next: validate the form").code, 0);
  const r = dx("resume", "todo-app");
  assert.match(r.out, /Note: Next: validate the form/);
  assert.match(r.out, /Journal .*Fixed the cart total in todo-app/);
  const json = JSON.parse(dx("resume", "todo-app", "--json").out) as { session: { note: string; noteBy: string } };
  assert.equal(json.session.noteBy, "you");
  dx("resume", "todo-app", "--clear");
  assert.equal((JSON.parse(dx("resume", "todo-app", "--json").out) as { session: { note?: string } }).session.note, undefined);
});

test("env lists what .env is missing, and exits 1 while something is", () => {
  const before = dx("env", "todo-app");
  assert.equal(before.code, 1);
  assert.match(before.out, /No \.env yet/);
  fs.writeFileSync(path.join(todo, ".env"), "API_URL=http://localhost:4000\nPORT=5173\n");
  const filled = dx("env", "todo-app");
  assert.match(filled.out, /Every variable in \.env\.example has a value/);
  assert.match(filled.out, /No keys or tokens in tracked files/);
  // The .gitignore rules that keep secrets out of git: listed, then added with --gitignore.
  assert.equal(filled.code, 1, "still missing .gitignore rules");
  assert.match(filled.out, /\.gitignore is missing what keeps secrets out of git/);
  assert.match(filled.out, /\*\.pem\s+Private keys and certificates/);
  const fixed = dx("env", "todo-app", "--gitignore");
  assert.equal(fixed.code, 0, fixed.out);
  assert.match(fixed.out, /todo-app: added .*\*\.pem.* to \.gitignore/);
  assert.match(fixed.out, /\.gitignore covers \.env files, private keys, certificates and keystores/);
});

test("status lists repositories with no remote and uncommitted work", () => {
  fs.writeFileSync(path.join(todo, "draft.js"), "x");
  const list = JSON.parse(dx("status", "--json").out) as { project: string; noRemote: boolean; untracked: number }[];
  const t = list.find((w) => w.project === "todo-app");
  assert.ok(t?.noRemote);
  assert.equal(t?.untracked, 1);
  // The .gitignore that dx env --gitignore changed above counts as a changed file.
  assert.match(dx("status").out, /todo-app \(main\)\s+no remote · 1 changed file\(s\) · 1 new file/);
});

test("clone sets up a repository without opening it", () => {
  const source = fs.mkdtempSync(path.join(os.tmpdir(), "dx-cli-source-"));
  fs.writeFileSync(path.join(source, "package.json"), JSON.stringify({ name: "api-gateway", private: true, scripts: { dev: "node server.js" } }));
  fs.writeFileSync(path.join(source, ".env.example"), "SECRET=\n");
  git(source, "init", "-q");
  git(source, "add", ".");
  git(source, "commit", "-qm", "first");
  const r = dx("clone", pathToFileURL(source).href, "--name", "api-gateway", "--no-open", "--json");
  assert.equal(r.code, 0, r.out + r.err);
  const result = JSON.parse(r.out) as { dir: string; env: { empty: string[] } };
  assert.equal(result.dir, path.join(root, "api-gateway"));
  assert.deepEqual(result.env.empty, ["SECRET"]);
  assert.ok(fs.existsSync(path.join(root, "api-gateway", ".env")));
  assert.equal(dx("clone", "not a url").code, 1);
});

test("machine: what a project needs, offline, and a PID it doesn't list is refused", () => {
  const legacy = project("legacy-api", { ".nvmrc": "8\n" });
  const r = dx("machine", "projects", "--offline", "--json");
  assert.equal(r.code, 0, r.err);
  const needs = JSON.parse(r.out).projects as { project: string; needs: { tool: string; ok: boolean; label: string }[] }[];
  const node = needs.find((p) => p.project === "legacy-api")?.needs.find((n) => n.tool === "node");
  assert.equal(node?.label, "Node 8");
  assert.equal(node?.ok, false, "Node 8 isn't what runs these tests");
  assert.equal(needs[0].project, "legacy-api", "projects with problems first");
  fs.rmSync(legacy, { recursive: true, force: true });

  const text = dx("machine", "projects", "--offline");
  assert.equal(text.code, 0, text.err);
  assert.match(text.out, /Your projects/);
  assert.equal(dx("machine", "--stop", "abc").code, 2, "a usage error");
  assert.equal(dx("machine", "nonsense").code, 2);
});

test("git shows the branch, staged and changed files, and the history as a graph", () => {
  const dir = project("notes-app", { "notes.md": "# Notes\n" });
  git(dir, "checkout", "-qb", "idea");
  fs.writeFileSync(path.join(dir, "idea.md"), "an idea\n");
  git(dir, "add", ".");
  git(dir, "commit", "-qm", "Write the idea down");
  git(dir, "checkout", "-q", "main");
  git(dir, "merge", "-q", "--no-ff", "-m", "Merge the idea", "idea");
  fs.writeFileSync(path.join(dir, "notes.md"), "# Notes\n\nmore\n");
  fs.writeFileSync(path.join(dir, "todo.md"), "- buy milk\n");
  git(dir, "add", "todo.md");

  const r = dx("git", "notes-app");
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^notes-app {2}main {2}no upstream/m);
  assert.match(r.out, /Staged \(1\)\n {2}A todo\.md/);
  assert.match(r.out, /Changes \(1\)\n {2}M notes\.md/);
  assert.match(r.out, /○ ╮ [0-9a-f]{7} Merge the idea \(main\)/, "the merge, with the branch it brought in opening beside it");
  assert.match(r.out, /│ ● [0-9a-f]{7} Write the idea down \(idea\)/);

  const json = JSON.parse(dx("git", "notes-app", "--json").out);
  assert.equal(json.graph.commits.length, 3);
  assert.equal(dx("git", "notes-app", "-n", "0").code, 2);
  assert.equal(dx("git", "no-such-project").code, 2);
});

test("dx assay hands a check to Assay, shows what it answered, and never allows anything for you", async () => {
  const bad = dx("assay");
  assert.notEqual(bad.code, 0);
  assert.match(bad.err, /dx assay <test\|look\|attack\|gremlins\|try>/);
  assert.match(dx("assay", "nonsense").err, /dx assay <test/);

  const app = project("assay-app", { "test.js": "x" });
  const log = path.join(root, "assay-calls.log");
  const standIn = path.join(root, "assay-stand-in.js");
  fs.writeFileSync(
    standIn,
    `const a = process.argv.slice(2);
require("node:fs").appendFileSync(${JSON.stringify(log)}, JSON.stringify(a) + "\\n");
if (a[0] === "try") { console.error("Trying an upgrade needs a person's yes: assay allow-run --network"); process.exit(1); }
if (a[0] === "test") { console.log(JSON.stringify({ schema: "assay.test/1", name: "assay-app", ok: false, passed: 4, failed: 1, secs: 1, command: "npm test", where: "here", failures: [{ name: "adds up", file: "cart.test.js", line: 3, message: "expected 3, got 2" }] })); process.exit(1); }
process.exit(0);
`,
  );
  const calls = () => fs.readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l) as string[]);
  try {
    // Without Assay: where to get it, and nothing run.
    env.ASSAY_BIN = path.join(root, "no-such-assay");
    const none = dx("assay", "test", "assay-app");
    assert.equal(none.code, 1, none.err);
    assert.match(none.out, /Assay isn't installed/);
    assert.match(none.out, /https:\/\/github\.com\//);
    assert.ok(!fs.existsSync(log), "nothing was run");
    dx("ui", "--stop");

    // With Assay: a failing test run is shown and the exit code says it failed.
    env.ASSAY_BIN = standIn;
    const t = dx("assay", "test", "assay-app", "--match", "adds up", "--coverage");
    assert.equal(t.code, 1, t.err + t.out);
    assert.match(t.out, /assay-app: tests fail in the project's own folder \(4 passed, 1 failed/);
    assert.match(t.out, /- adds up \(cart\.test\.js:3\): expected 3, got 2/);
    assert.deepEqual(calls().at(-1), ["test", "--match", "adds up", "--coverage", "--here", "--repo", app, "--json"]);
    const copy = dx("assay", "test", "assay-app", "--copy");
    assert.ok(!calls().at(-1)!.includes("--here"), "--copy tests the committed copy");
    assert.equal(copy.code, 1);

    // What a person has to allow comes back as the command to run in a terminal; allow-run is never run.
    const before = calls().length;
    const tried = dx("assay", "try", "assay-app", "--package", "react", "--version", "19");
    assert.equal(tried.code, 1, tried.err + tried.out);
    assert.match(tried.out, /A person has to allow it, once, in a terminal: assay allow-run --network/);
    assert.match(tried.err + tried.out, /Run that in a terminal/);
    assert.ok(calls().slice(before).every((a) => a[0] === "try"), "only the check ran");

    // A value that could be an option is refused before Assay is asked.
    const refused = dx("assay", "look", "assay-app", "--range", "--output=x");
    assert.notEqual(refused.code, 0);
    assert.ok(calls().slice(before).length === 1, "Assay wasn't asked");
  } finally {
    dx("ui", "--stop");
  }
});
