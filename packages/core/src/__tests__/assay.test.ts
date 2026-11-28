import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

// The hand-off to Assay: arguments built from checked values only, the answer read from Assay's
// JSON, a permission Assay asks a person for handed back and never run, and a computer without
// Assay told where to get it. A stand-in `assay` (a node script named by ASSAY_BIN) stands for the
// real one; nothing real is run.
const home = fs.mkdtempSync(path.join(os.tmpdir(), "dx-assay-home-"));
process.env.DX_HOME = home;
const { assayArgs, AssayInputError, assayStatus, runAssay, readAnswer, permissionNeeded, launchFor, summaryLine, harFromActivity, withHar, describeAssay, ASSAY_URL } = await import("../tools/assay.js");
const { readRuns } = await import("../runs.js");

const work = fs.mkdtempSync(path.join(os.tmpdir(), "dx-assay-"));
const project = path.join(work, "shop-website");
fs.mkdirSync(project);
after(() => {
  fs.rmSync(work, { recursive: true, force: true });
  fs.rmSync(home, { recursive: true, force: true });
});

// A stand-in Assay: records its arguments, answers by command like the real JSON contracts do.
const standIn = path.join(work, "assay-stand-in.js");
fs.writeFileSync(
  standIn,
  `const a = process.argv.slice(2);
require("node:fs").appendFileSync(${JSON.stringify(path.join(work, "calls.log"))}, JSON.stringify({ args: a, cwd: process.cwd() }) + "\\n");
const cmd = a[0];
if (cmd === "try") { console.error("assay try needs a person's yes first. Run  assay allow-run --network  in the repository."); process.exit(1); }
if (cmd === "test") { console.log(JSON.stringify({ schema: "assay.test/1", ok: false, passed: 7, failed: 2, failures: [{ name: "adds up" }] })); process.exit(1); }
if (cmd === "look") { console.log(JSON.stringify({ schema: "assay.look/1", look: { ran: true }, findings: [{ title: "Things overlap on /" }] })); process.exit(0); }
if (cmd === "attack") { console.log(JSON.stringify({ schema: "assay.attack/1", findings: [] })); process.exit(0); }
console.error("not a command"); process.exit(1);
`,
);
const calls = () => fs.readFileSync(path.join(work, "calls.log"), "utf8").trim().split("\n").map((l) => JSON.parse(l) as { args: string[]; cwd: string });

test("the arguments are built from checked values", () => {
  assert.deepEqual(assayArgs("test", { dir: project, match: "adds up", coverage: true }), ["test", "--match", "adds up", "--coverage", "--repo", project, "--json"]);
  assert.deepEqual(assayArgs("look", { dir: project, range: "main..HEAD", pages: ["/", "/cart"] }), ["look", "main..HEAD", "--pages", "/,/cart", "--repo", project, "--json"]);
  assert.deepEqual(assayArgs("attack", { dir: project, url: "http://localhost:3000/anything?x=1" }), ["attack", "--url", "http://localhost:3000", "--repo", project, "--json"], "only the origin of the address goes on");
  assert.deepEqual(assayArgs("gremlins", { dir: project, url: "http://shop.localhost", actions: 60, seed: 7, pages: ["/cart"] }), ["gremlins", "--url", "http://shop.localhost", "--actions", "60", "--seed", "7", "--page", "/cart", "--repo", project, "--json"]);
  assert.deepEqual(assayArgs("try", { dir: project, package: "react", version: "19" }), ["try", "react@19", "--repo", project, "--json"]);
  assert.deepEqual(assayArgs("try", { dir: project, package: "@scope/pkg" }), ["try", "@scope/pkg", "--repo", project, "--json"]);
  assert.deepEqual(assayArgs("test", { dir: project, here: true, changed: true }), ["test", "--here", "--changed", "--repo", project, "--json"]);
});

test("a request can't turn on what a person has to allow, or smuggle in an option or a command", () => {
  const refused = (check: "test" | "look" | "attack" | "gremlins" | "try", input: Record<string, unknown>) => assert.throws(() => assayArgs(check, { dir: project, ...input }), AssayInputError, JSON.stringify(input));
  refused("test", { match: "--coverage" });
  refused("test", { files: ["../outside.test.js"] });
  refused("test", { files: [path.join(work, "x.test.js")] });
  refused("test", { files: ["-x"] });
  refused("test", { changed: true }); // only with here
  refused("look", { range: "--output=/etc/x" });
  refused("look", { range: "main; calc" });
  refused("look", { pages: ["cart"] });
  refused("look", { pages: ["//evil.example"] });
  refused("look", { pages: ["/a/../b"] });
  refused("attack", {}); // needs an address
  refused("attack", { url: "https://example.com" }); // not this computer
  refused("attack", { url: "http://user:pw@localhost:3000" });
  refused("attack", { url: "http://localhost.evil.example" });
  refused("gremlins", { url: "http://localhost:3000", actions: 100000 });
  refused("try", { package: "react; ls" });
  refused("try", { package: "react", version: "^19" });
  refused("try", { package: "react", version: "19 --scripts" });
  refused("try", {}); // needs a package
  // Nothing dx builds can carry the flags that are a person's alone.
  for (const flag of ["--writes", "--network", "--scripts", "--serve", "--command", "allow-run"]) {
    for (const check of ["test", "look", "attack", "gremlins", "try"] as const) {
      let args: string[] = [];
      try {
        args = assayArgs(check, { dir: project, url: "http://localhost:3000", package: "react", version: "19", pages: ["/"], match: "ok", range: "main..HEAD" });
      } catch {
        // not valid for this check: fine
      }
      assert.ok(!args.includes(flag), `${check} never carries ${flag}`);
    }
  }
});

test("Assay's JSON is read, a failing test is an answer, and the words are kept when there is no JSON", () => {
  const r = readAnswer("test", { code: 1, stdout: '{"schema":"assay.test/1","passed":7,"failed":2}', stderr: "", timedOut: false });
  assert.equal(r.ok, true);
  assert.equal(r.code, 1);
  assert.equal(summaryLine(r), "7 passed, 2 failed");
  const t = readAnswer("try", { code: 1, stdout: "", stderr: "Which package? assay try react", timedOut: false });
  assert.equal(t.ok, false);
  assert.match(t.text, /Which package/);
  const slow = readAnswer("look", { code: 1, stdout: "", stderr: "", timedOut: true });
  assert.equal(slow.timedOut, true);
  assert.equal(summaryLine(slow), "timed out");
  assert.equal(summaryLine(readAnswer("attack", { code: 0, stdout: '{"schema":"assay.attack/1","findings":[{},{}]}', stderr: "", timedOut: false })), "2 findings");
  assert.equal(summaryLine(readAnswer("try", { code: 0, stdout: '{"schema":"assay.try/1","verdict":"breaks"}', stderr: "", timedOut: false })), "breaks");
});

test("a permission Assay asks a person for is named exactly and handed back", () => {
  assert.deepEqual(permissionNeeded("Run  assay allow-run --network  in the repository first."), { command: "assay allow-run --network", why: "Trying an upgrade lets the package manager reach its registry." });
  assert.equal(permissionNeeded("Run  assay allow-run --writes  first")?.command, "assay allow-run --writes");
  assert.equal(permissionNeeded("Run  assay allow-run --here  first")?.command, "assay allow-run --here");
  assert.equal(permissionNeeded("A person has to allow this first: assay allow-run")?.command, "assay allow-run");
  assert.equal(permissionNeeded("Which package? assay try react"), undefined);
});

test("with Assay on this computer, a check runs it with fixed arguments in the project and the answer is read", async () => {
  const env = { ...process.env, ASSAY_BIN: standIn };
  assert.equal((await assayStatus(env)).installed, true);
  const t = await runAssay("test", { dir: project, match: "adds up" }, { env, source: "test" });
  assert.equal(t.ok, true);
  assert.equal(t.json?.failed, 2);
  const l = await runAssay("look", { dir: project, range: "main..HEAD" }, { env });
  assert.equal(l.code, 0);
  assert.equal((l.json?.findings as unknown[]).length, 1);
  const log = calls();
  assert.deepEqual(log[0].args, ["test", "--match", "adds up", "--repo", project, "--json"]);
  assert.equal(fs.realpathSync(log[0].cwd), fs.realpathSync(project), "it runs in the project's folder");
  const runs = readRuns(10);
  assert.ok(runs.some((r) => r.tool === "assay.test" && r.ok === false && r.detail === "7 passed, 2 failed" && r.source === "test"), "recorded in dx runs");
  assert.ok(runs.some((r) => r.tool === "assay.look" && r.ok === true), "a clean answer is recorded as fine");
});

test("what a person must allow comes back as a command to show, and dx never runs it", async () => {
  const env = { ...process.env, ASSAY_BIN: standIn };
  const before = calls().length;
  const r = await runAssay("try", { dir: project, package: "react", version: "19" }, { env });
  assert.equal(r.ok, false);
  assert.equal(r.needs?.command, "assay allow-run --network");
  const after = calls().slice(before);
  assert.equal(after.length, 1, "Assay was asked once");
  assert.ok(after.every((c) => c.args[0] === "try"), "only the check was run, never allow-run");
});

test("without Assay, dx says where to get it and starts nothing", async () => {
  const env = { ...process.env, ASSAY_BIN: path.join(work, "no-such-assay") };
  const status = await assayStatus(env);
  assert.equal(status.installed, false);
  assert.equal(status.installUrl, ASSAY_URL);
  assert.ok(status.install.some((c) => c.includes(ASSAY_URL)));
  const r = await runAssay("test", { dir: project }, { env });
  assert.equal(r.missing, true);
  assert.equal(r.ok, false);
  assert.match(r.text, /isn't installed/);
  assert.equal(summaryLine(r), "Assay isn't installed");
});

test("a Windows npm shim is run through the script it names, with no shell", () => {
  const shimDir = path.join(work, "shim");
  fs.mkdirSync(path.join(shimDir, "node_modules", "@assay", "cli", "dist"), { recursive: true });
  const script = path.join(shimDir, "node_modules", "@assay", "cli", "dist", "index.js");
  fs.writeFileSync(script, "");
  const shim = path.join(shimDir, "assay.cmd");
  fs.writeFileSync(shim, '@ECHO off\r\nGOTO start\r\n:start\r\nendLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@assay\\cli\\dist\\index.js" %*\r\n');
  const l = launchFor(shim, ["look", "--repo", "C:\\x y", "--json"], "win32");
  assert.equal(l.file, process.execPath);
  assert.deepEqual(l.args, [script, "look", "--repo", "C:\\x y", "--json"]);
  assert.equal(l.verbatim, undefined);
  // A script given directly runs with node; a plain program runs as it is.
  assert.deepEqual(launchFor(script, ["x"], "linux"), { file: process.execPath, args: [script, "x"] });
  assert.deepEqual(launchFor("/usr/local/bin/assay", ["x"], "linux"), { file: "/usr/local/bin/assay", args: ["x"] });
  // A shim with no script to find only gets plain arguments.
  const odd = path.join(shimDir, "odd.cmd");
  fs.writeFileSync(odd, "@echo off\r\n");
  assert.throws(() => launchFor(odd, ["--match", "a & b"], "win32"), AssayInputError);
  assert.equal(launchFor(odd, ["look", "--json"], "win32").file, "cmd.exe");
});

test("what dx recorded goes to Assay as a HAR with methods and paths only, from a file dx wrote itself", async () => {
  const at = "2026-11-28T10:00:00.000Z";
  const ev = (o: Record<string, unknown>) => ({ id: 1, at, dir: project, project: "shop-website", text: "", ...o }) as never;
  const events = [
    ev({ type: "page", url: "http://shop.localhost/cart?coupon=SECRET1", status: 200 }),
    ev({ type: "request", method: "post", url: "http://shop.localhost/api/cart?token=SECRET2", status: 201, requestHeaders: { cookie: "sid=SECRET3" }, requestBody: '{"card":"SECRET4"}', responseHeaders: { "content-type": "application/json; charset=utf-8" } }),
    ev({ type: "request", method: "POST", url: "http://shop.localhost/api/cart?x=2", status: 201 }),
    ev({ type: "click", text: "Clicked button" }),
  ];
  const har = harFromActivity(events);
  const text = JSON.stringify(har);
  for (const secret of ["SECRET1", "SECRET2", "SECRET3", "SECRET4", "cookie"]) assert.ok(!text.includes(secret), `${secret} never reaches the file`);
  assert.equal(har.log.entries.length, 2, "the same call is listed once, and a click isn't a call");
  assert.deepEqual(har.log.entries[1], { request: { method: "POST", url: "http://shop.localhost/api/cart" }, response: { status: 201, content: { mimeType: "application/json" } }, _resourceType: "xhr" });

  let written: string | undefined;
  await withHar(events, async (file) => {
    written = file;
    assert.ok(file && fs.existsSync(file));
    assert.deepEqual(assayArgs("attack", { dir: project, url: "http://shop.localhost", har: file }).slice(0, 5), ["attack", "--url", "http://shop.localhost", "--har", file]);
  });
  assert.ok(written && !fs.existsSync(path.dirname(written)), "the file is removed after the call");
  await withHar([], async (file) => assert.equal(file, undefined, "nothing recorded, nothing written"));
  assert.throws(() => assayArgs("attack", { dir: project, url: "http://localhost:3000", har: path.join(project, "x.har") }), AssayInputError, "a file that isn't dx's own is refused");
  assert.throws(() => assayArgs("attack", { dir: project, url: "http://localhost:3000", har: "/etc/passwd" }), AssayInputError);
});

test("each answer is told in a few lines, with the failing items first and a pointer to the rest", () => {
  const ans = (json: Record<string, unknown>, code = 0) => readAnswer("test", { code, stdout: JSON.stringify(json), stderr: "", timedOut: false });
  const failures = Array.from({ length: 12 }, (_, i) => ({ name: `case ${i}`, file: "cart.test.js", line: i + 1, message: "expected 3, got 2", expected: "3", actual: "2" }));
  const t = describeAssay(ans({ schema: "assay.test/1", name: "shop-website", ok: false, passed: 30, failed: 12, secs: 4, command: "npm test", where: "here", failures, coverage: { lines: 71.5, files: [{ file: "src/cart.js", lines: 12 }], fileCount: 9 } }, 1));
  assert.match(t, /shop-website: tests fail in the project's own folder \(30 passed, 12 failed/);
  assert.match(t, /- case 0 \(cart\.test\.js:1\): expected 3, got 2 — expected 3, got 2/);
  assert.match(t, /…and 2 more/);
  assert.match(t, /Coverage: 71\.5% of lines\. Least covered: src\/cart\.js 12%/);
  assert.equal(t.split("\n").filter((l) => l.startsWith("- ")).length, 10);

  const look = describeAssay(ans({ schema: "assay.look/1", look: { ran: true, pages: ["/", "/cart"], newProblems: 1 }, verdict: { headline: "1 thing to decide" }, findings: [{ title: "Things overlap on / when mirrored", severity: "medium", tier: "proven", file: "src/app.css", line: 12 }] }));
  assert.match(look, /2 page\(s\), 1 new problem\(s\)\. 1 thing to decide/);
  assert.match(look, /- \[medium, proven\] Things overlap on \/ when mirrored \(src\/app\.css:12\)/);

  const attack = describeAssay(ans({ schema: "assay.attack/1", url: "http://localhost:3000", requests: 40, findings: [{ severity: "high", tier: "proven", title: "No security headers", proof: "GET / → 200", fix: "Add them.", where: "server.js" }], skipped: ["CSRF: needs --writes"] }));
  assert.match(attack, /1 finding\(s\) \(40 requests\)/);
  assert.match(attack, /\[high, proven\] No security headers: GET \/ → 200\. Add them\. \(server\.js\)/);
  assert.match(attack, /Not tried: CSRF: needs --writes/);

  const gremlins = describeAssay(ans({ schema: "assay.gremlins/1", id: "g-1", seed: 7, url: "http://localhost:3000", actions: 40, findings: [{ kind: "exception", severity: "high", title: "Uncaught error", text: "x is undefined", step: 12, count: 2 }] }));
  assert.match(gremlins, /seed 7.*40 actions, 1 problem\(s\)\. Replay: assay gremlins replay g-1/);
  assert.match(gremlins, /\[exception, high\] Uncaught error: x is undefined \(after step 12, 2 times\)/);

  const tried = describeAssay(ans({ schema: "assay.try/1", verdict: "breaks", target: { name: "react", from: "18.2.0", to: "19.0.0" }, summary: ["2 tests fail now that passed"] }));
  assert.match(tried, /react 18\.2\.0 → 19\.0\.0: breaks/);
  assert.match(tried, /- 2 tests fail now that passed/);

  assert.match(describeAssay({ check: "try", ok: false, code: 1, text: "x", needs: { command: "assay allow-run --network", why: "Trying an upgrade lets the package manager reach its registry." } }), /A person has to allow it, once, in a terminal: assay allow-run --network/);
  assert.match(describeAssay({ check: "test", ok: false, code: -1, text: "", missing: true }), /Assay isn't installed/);
});
