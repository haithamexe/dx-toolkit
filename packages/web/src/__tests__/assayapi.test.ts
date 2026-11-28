import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";

// Checks by Assay through the dashboard: a check is handed to Assay (a stand-in here, named by
// ASSAY_BIN) with fixed arguments, the job is polled, what Assay asks a person to allow is shown and
// never run, and a computer without Assay is told where to get it. Nothing real is run.
const home = fs.mkdtempSync(path.join(os.tmpdir(), "dx-assayapi-home-"));
const root = fs.mkdtempSync(path.join(os.tmpdir(), "dx-assayapi-projects-"));
process.env.DX_HOME = home;
fs.writeFileSync(path.join(home, "config.json"), JSON.stringify({ projectsRoots: [root], editor: "code", autoConnectAi: false, localDomainsPort: 0 }));

const shop = path.join(root, "shop-website");
fs.mkdirSync(shop, { recursive: true });
fs.writeFileSync(path.join(shop, "package.json"), JSON.stringify({ name: "shop-website" }));
execFileSync("git", ["init", "-q", "-b", "main"], { cwd: shop, stdio: "ignore" });

const log = path.join(root, "calls.log");
const standIn = path.join(root, "assay-stand-in.js");
fs.writeFileSync(
  standIn,
  `const a = process.argv.slice(2);
require("node:fs").appendFileSync(${JSON.stringify(log)}, JSON.stringify(a) + "\\n");
if (a[0] === "test" && a.includes("--here") && process.env.ASSAY_STAND_IN_NEEDS_HERE) { console.error("Testing your own folder needs a person's yes: assay allow-run --here"); process.exit(1); }
if (a[0] === "test") { console.log(JSON.stringify({ schema: "assay.test/1", ok: false, passed: 3, failed: 1, failures: [{ name: "adds up", file: "cart.test.js", line: 4, message: "expected 3, got 2" }] })); process.exit(1); }
if (a[0] === "look") { console.log(JSON.stringify({ schema: "assay.look/1", look: { ran: true }, findings: [{ title: "Things overlap on /", tier: "proven" }] })); process.exit(0); }
process.exit(1);
`,
);
const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l) as string[]) : []);

const { startDashboard } = await import("../server.js");
let dashboard: Awaited<ReturnType<typeof startDashboard>>;
before(async () => {
  dashboard = await startDashboard({ port: 0 });
});
after(async () => {
  await dashboard.close();
  fs.rmSync(home, { recursive: true, force: true });
  fs.rmSync(root, { recursive: true, force: true });
});

async function call(p: string, body?: unknown) {
  const res = await fetch(new URL(p, dashboard.url), {
    method: body === undefined ? "GET" : "POST",
    headers: { "X-DX-Token": dashboard.token, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json()) as any };
}
async function finished(id: string) {
  for (let i = 0; i < 100; i++) {
    const r = await call(`/api/assay/job?id=${id}`);
    if (r.data.finishedAt) return r.data;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("the job never finished");
}

test("without Assay, the status says where to get it and a run is refused", async () => {
  process.env.ASSAY_BIN = path.join(root, "not-here");
  const s = await call(`/api/assay?dir=${encodeURIComponent(shop)}`);
  assert.equal(s.status, 200);
  assert.equal(s.data.status.installed, false);
  assert.match(s.data.status.installUrl, /^https:\/\/github\.com\//);
  assert.ok(s.data.status.install.length >= 3);
  const r = await call("/api/assay/run", { dir: shop, check: "test" });
  assert.equal(r.status, 409);
  assert.match(r.data.error, /isn't installed/);
  assert.equal(calls().length, 0, "nothing was started");
});

test("with Assay, a check is handed over with fixed arguments and its answer is shown", async () => {
  process.env.ASSAY_BIN = standIn;
  assert.equal((await call(`/api/assay?dir=${encodeURIComponent(shop)}`)).data.status.installed, true);
  const started = await call("/api/assay/run", { dir: shop, check: "test", match: "adds up", coverage: true });
  assert.equal(started.status, 200);
  const job = await finished(started.data.id);
  assert.equal(job.phase, "done");
  assert.equal(job.result.json.failed, 1);
  assert.equal(job.result.json.failures[0].file, "cart.test.js");
  const args = calls().at(-1)!;
  assert.deepEqual(args, ["test", "--match", "adds up", "--coverage", "--here", "--repo", shop, "--json"], "dx tests the folder being worked on, and says so with --here");
  const l = await finished((await call("/api/assay/run", { dir: shop, check: "look", range: "main..HEAD", pages: ["/"] })).data.id);
  assert.equal(l.result.json.findings[0].tier, "proven");
  assert.deepEqual(calls().at(-1)!.slice(0, 4), ["look", "main..HEAD", "--pages", "/"]);
  const latest = (await call(`/api/assay?dir=${encodeURIComponent(shop)}`)).data.latest;
  assert.equal(latest.test.result.json.passed, 3);
  assert.equal(latest.look.phase, "done");
});

test("what Assay asks a person to allow is handed back as the command to show, and never run", async () => {
  process.env.ASSAY_BIN = standIn;
  process.env.ASSAY_STAND_IN_NEEDS_HERE = "1";
  const before = calls().length;
  const job = await finished((await call("/api/assay/run", { dir: shop, check: "test" })).data.id);
  assert.equal(job.result.ok, false);
  assert.equal(job.result.needs.command, "assay allow-run --here");
  const after = calls().slice(before);
  assert.equal(after.length, 1);
  assert.ok(after.every((a) => a[0] === "test"), "only the check ran; allow-run never did");
  // Running in a copy of the commit is a choice the page can make; it needs no second yes.
  delete process.env.ASSAY_STAND_IN_NEEDS_HERE;
  const copy = await finished((await call("/api/assay/run", { dir: shop, check: "test", here: false })).data.id);
  assert.ok(!calls().at(-1)!.includes("--here"));
  assert.equal(copy.phase, "done");
});

test("what a request can give is checked, and only a known project is run", async () => {
  process.env.ASSAY_BIN = standIn;
  const bad = async (body: Record<string, unknown>) => (await call("/api/assay/run", { dir: shop, ...body })).status;
  assert.equal(await bad({ check: "nothing" }), 400);
  assert.equal(await bad({ check: "look", range: "--output=x" }), 400);
  assert.equal(await bad({ check: "look", pages: ["cart"] }), 400);
  assert.equal(await bad({ check: "test", match: "--coverage" }), 400);
  assert.equal(await bad({ check: "try", package: "react; ls" }), 400);
  assert.equal(await bad({ check: "try", package: "react", version: "^19" }), 400);
  assert.equal(await bad({ check: "try" }), 400);
  assert.equal((await call("/api/assay/run", { dir: root, check: "test" })).status, 404, "a folder dx doesn't know is refused");
  const ignored = await call("/api/assay/run", { dir: shop, check: "test", writes: true, network: true, scripts: true, command: "rm -rf /" });
  assert.equal(ignored.status, 200, "flags that are a person's alone are ignored, not passed on");
  await finished(ignored.data.id);
  const args = calls().at(-1)!;
  for (const flag of ["--writes", "--network", "--scripts", "--command", "allow-run"]) assert.ok(!args.includes(flag));
  assert.equal((await call("/api/assay/job?id=nope")).status, 404);
});
