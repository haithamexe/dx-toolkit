import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { recordRun } from "../runs.js";
import type { ActivityEvent } from "./activity.js";
import { commandExists } from "./doctor.js";

/**
 * The hand-off to Assay. dx runs a project and works on it; checking it (tests, how pages look and
 * behave, the security pass, random clicking, trying an upgrade) is Assay's job, so dx does not
 * carry a copy of any of it. When Assay is on this computer dx runs it with fixed arguments and
 * `--json`, and shows what it answered. When it is not, dx says where to get it.
 *
 * Rules kept here:
 * - Every argument is built from a checked value, never taken from a request as it is, and the
 *   process starts without a shell (a Windows `.cmd` shim is read and its script run with node).
 * - dx never turns Assay's permission on. When Assay says a person has to allow something
 *   (`assay allow-run …`), that command is handed back to be shown, never run.
 * - An agent's session for signed-in checks is never passed on: it stays in Assay's own
 *   environment variables (ASSAY_SESSION_COOKIE), which dx does not read or write.
 * - Assay never needs dx.
 */

export const ASSAY_URL = "https://github.com/haithamexe/assay";

export type AssayCheck = "test" | "look" | "attack" | "gremlins" | "try";

export interface AssayStatus {
  installed: boolean;
  /** What dx would start. */
  path?: string;
  installUrl: string;
  /** How to get it, as commands to copy. */
  install: string[];
}

export interface AssayResult {
  check: AssayCheck;
  /** Assay ran and its answer could be read (a failing test is still an answer). */
  ok: boolean;
  /** Assay's own exit code: 0 clear, 1 something failed, 2 a gate you set tripped. */
  code: number;
  /** The answer, `schema` first (assay.test/1, assay.look/1 …). */
  json?: Record<string, unknown>;
  /** The words, when there was no JSON to read. */
  text: string;
  /** A person has to allow this first: the exact command Assay named, to show and never to run. */
  needs?: { command: string; why: string };
  /** dx could not start Assay at all. */
  missing?: boolean;
  timedOut?: boolean;
}

/** Where Assay is, if it is: ASSAY_BIN (a path), else `assay` on the PATH. */
export async function assayCli(env: NodeJS.ProcessEnv = process.env): Promise<string | undefined> {
  const named = env.ASSAY_BIN?.trim();
  if (named) return fs.existsSync(named) ? named : undefined;
  return commandExists("assay");
}

export async function assayStatus(env: NodeJS.ProcessEnv = process.env): Promise<AssayStatus> {
  const found = await assayCli(env);
  return {
    installed: !!found,
    path: found,
    installUrl: ASSAY_URL,
    install: [`git clone ${ASSAY_URL}.git`, "cd assay", "npm install", "npm run build", "npm link ./packages/cli"],
  };
}

// ----------------------------------------------------------------------------- checked inputs

const PLAIN = /^[^\s\x00-\x1f"'`$&|<>^%\\;(){}*?!#]+$/;

export interface AssayInput {
  /** The project's folder; a known project, found by the caller. */
  dir: string;
  /** look: a commit, a range (A..B, A...B) or nothing for the branch. */
  range?: string;
  /** look, attack, try: paths on the app, e.g. ["/", "/cart"]. */
  pages?: string[];
  /** test: a name filter and files. */
  match?: string;
  files?: string[];
  coverage?: boolean;
  /** test: run in the project's own folder with uncommitted work (Assay asks for `assay allow-run --here`), and only tests related to it. */
  here?: boolean;
  changed?: boolean;
  /** attack, gremlins: an app that is already running, on this computer. */
  url?: string;
  /** gremlins. */
  actions?: number;
  seed?: number;
  /** attack: a HAR file dx wrote itself from what it recorded (`harFromActivity`), so Assay knows the app's calls. */
  har?: string;
  /** try: the package and a version or tag. */
  package?: string;
  version?: string;
  /** Seconds. */
  timeout?: number;
}

export class AssayInputError extends Error {}

function bad(what: string): never {
  throw new AssayInputError(what);
}

function checkedPath(p: string): string {
  if (typeof p !== "string" || !/^\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]{0,200}$/.test(p) || p.includes("//") || p.includes("..")) bad(`"${String(p).slice(0, 40)}" isn't a path on the app (start it with one /).`);
  return p;
}

/** Only a file dx wrote itself, in its own temp folder. */
function checkedHar(p: string): string {
  const resolved = path.resolve(p);
  const folder = path.resolve(os.tmpdir());
  if (!resolved.startsWith(folder + path.sep) || !/[\\/]dx-har-[A-Za-z0-9]+[\\/]recorded\.har$/.test(resolved)) bad("That isn't a file dx wrote.");
  return resolved;
}

function checkedRev(r: string): string {
  if (typeof r !== "string" || r.length > 100 || r.startsWith("-") || !/^[A-Za-z0-9._/^~@{}-]+(\.\.\.?[A-Za-z0-9._/^~@{}-]+)?$/.test(r)) bad(`"${String(r).slice(0, 40)}" isn't a commit or a range.`);
  return r;
}

function loopback(raw: string): string {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return bad("The app's address isn't a web address.");
  }
  if ((u.protocol !== "http:" && u.protocol !== "https:") || u.username || u.password) bad("The app's address must be http(s) without a user name.");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) && !u.hostname.endsWith(".localhost")) bad("Assay's attack and gremlins only go to an app on this computer.");
  return u.origin;
}

function int(n: unknown, min: number, max: number, name: string): string {
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) bad(`${name} must be a whole number from ${min} to ${max}.`);
  return String(n);
}

/** The arguments for one check, from checked values only. Nothing here turns a permission on. */
export function assayArgs(check: AssayCheck, input: AssayInput): string[] {
  const args: string[] = [];
  const pages = input.pages?.length ? ["--pages", input.pages.slice(0, 8).map(checkedPath).join(",")] : [];
  if (check === "test") {
    args.push("test");
    if (input.match) {
      if (input.match.length > 200 || input.match.startsWith("-") || /[\x00-\x1f]/.test(input.match)) bad("That test name filter isn't allowed.");
      args.push("--match", input.match);
    }
    if (input.files?.length) {
      const files = input.files.slice(0, 40);
      for (const f of files) if (f.startsWith("-") || f.includes(",") || f.includes("..") || path.isAbsolute(f) || /[\x00-\x1f"]/.test(f)) bad(`"${f.slice(0, 40)}" isn't a test file in the project.`);
      args.push("--files", files.join(","));
    }
    if (input.coverage) args.push("--coverage");
    if (input.here) args.push("--here");
    if (input.changed) {
      if (!input.here) bad("Only tests related to uncommitted changes needs the project's own folder (here).");
      args.push("--changed");
    }
    if (input.timeout !== undefined) args.push("--timeout", int(input.timeout, 10, 3600, "The time limit"));
  } else if (check === "look") {
    args.push("look");
    if (input.range) args.push(checkedRev(input.range));
    args.push(...pages);
  } else if (check === "attack") {
    if (!input.url) bad("Attack needs the address of the app that is running.");
    args.push("attack", "--url", loopback(input.url), ...pages);
    if (input.har) args.push("--har", checkedHar(input.har));
  } else if (check === "gremlins") {
    if (!input.url) bad("Gremlins needs the address of the app that is running.");
    args.push("gremlins", "--url", loopback(input.url));
    if (input.actions !== undefined) args.push("--actions", int(input.actions, 5, 500, "Actions"));
    if (input.seed !== undefined) args.push("--seed", int(input.seed, 0, 2_000_000_000, "The seed"));
    if (input.pages?.[0]) args.push("--page", checkedPath(input.pages[0]));
  } else {
    if (!input.package || !/^(@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/.test(input.package) || input.package.length > 214) bad("That isn't a package name.");
    if (input.version !== undefined && !/^(\d+(\.\d+){0,2}|[a-z][a-z0-9.-]{0,40})$/.test(input.version)) bad("A version is a number like 19 or 19.1.0, or a tag like latest.");
    args.push("try", input.version ? `${input.package}@${input.version}` : input.package, ...pages);
  }
  args.push("--repo", input.dir, "--json");
  return args;
}

// ----------------------------------------------------------------------------- starting it

interface Launch {
  file: string;
  args: string[];
  verbatim?: boolean;
}

/** On Windows an npm shim (`assay.cmd`) names the node script it runs; run that script directly. */
function shimScript(shim: string): string | undefined {
  try {
    const text = fs.readFileSync(shim, "utf8");
    const m = /"%dp0%\\([^"\r\n]+?\.(?:js|mjs|cjs))"/i.exec(text) ?? /"%~dp0\\([^"\r\n]+?\.(?:js|mjs|cjs))"/i.exec(text);
    if (!m) return undefined;
    // The shim writes Windows separators; on another system (a test run, say) they are turned into that system's own.
    const script = path.join(path.dirname(shim), m[1].replace(/[\\/]/g, path.sep));
    return fs.existsSync(script) ? script : undefined;
  } catch {
    return undefined;
  }
}

export function launchFor(cli: string, args: string[], platform: NodeJS.Platform = process.platform): Launch {
  if (/\.(js|mjs|cjs)$/i.test(cli)) return { file: process.execPath, args: [cli, ...args] };
  if (platform === "win32" && /\.(cmd|bat)$/i.test(cli)) {
    const script = shimScript(cli);
    if (script) return { file: process.execPath, args: [script, ...args] };
    // No script found: cmd.exe reads the line, so only plain characters may reach it.
    for (const a of args) if (!PLAIN.test(a) && !/^[A-Za-z]:[\\/][^"\x00-\x1f&|<>^%]*$/.test(a)) bad("That can't be passed to Assay through a Windows shim; run it from a terminal.");
    return { file: "cmd.exe", args: ["/d", "/s", "/c", `""${cli}" ${args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(" ")}"`], verbatim: true };
  }
  return { file: cli, args };
}

/** What Assay's error says a person has to do first, if it says so. */
export function permissionNeeded(stderr: string): { command: string; why: string } | undefined {
  const m = /(assay allow-run(?: --(?:network|writes|here))*)/.exec(stderr);
  if (!m || !/allow/i.test(stderr)) return undefined;
  const command = m[1].trim();
  const why = /--network/.test(command) ? "Trying an upgrade lets the package manager reach its registry." : /--writes/.test(command) ? "This sends requests or clicks that can change the app's data." : /--here/.test(command) ? "This runs in your own folder, uncommitted work included." : "Assay runs a project's own code only after you allow it, once, in a terminal.";
  return { command, why };
}

export interface RunAssayOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
  /** Recorded in `dx runs` under this source. */
  source?: string;
  /** The project's name, so Home, the PR proof and `dx_status` can say how its last run went. */
  project?: string;
}

/** Runs one Assay check and reads its answer. Never throws for a check that failed or was refused. */
export async function runAssay(check: AssayCheck, input: AssayInput, options: RunAssayOptions = {}): Promise<AssayResult> {
  const args = assayArgs(check, input);
  const env = options.env ?? process.env;
  const cli = await assayCli(env);
  if (!cli) return { check, ok: false, code: -1, text: `Assay isn't installed. Get it at ${ASSAY_URL}`, missing: true };
  const launch = launchFor(cli, args);
  const timeoutMs = options.timeoutMs ?? 20 * 60_000;
  const r = await new Promise<{ code: number; stdout: string; stderr: string; timedOut: boolean }>((resolve) => {
    const child = spawn(launch.file, launch.args, { cwd: input.dir, windowsHide: true, windowsVerbatimArguments: launch.verbatim, env: { ...env, NO_COLOR: "1" } });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    const abort = () => child.kill();
    options.signal?.addEventListener("abort", abort, { once: true });
    child.stdout.on("data", (b: Buffer) => (stdout += b.toString("utf8")));
    child.stderr.on("data", (b: Buffer) => (stderr += b.toString("utf8")));
    child.once("error", (e) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: e.message, timedOut });
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
      resolve({ code: code ?? 1, stdout, stderr, timedOut });
    });
  });
  const result = readAnswer(check, r);
  recordRun(`assay.${check}`, result.ok && result.code === 0, summaryLine(result), options.source ?? "cli", options.project ? { project: options.project } : {});
  return result;
}

/** Assay's answer, or why there isn't one. Pure, so it can be tested without Assay. */
export function readAnswer(check: AssayCheck, r: { code: number; stdout: string; stderr: string; timedOut: boolean }): AssayResult {
  if (r.timedOut) return { check, ok: false, code: r.code, text: "Assay didn't finish in time.", timedOut: true };
  const needs = permissionNeeded(r.stderr);
  if (needs) return { check, ok: false, code: r.code, text: firstLine(r.stderr), needs };
  const start = r.stdout.indexOf("{");
  if (start >= 0) {
    try {
      const json = JSON.parse(r.stdout.slice(start)) as Record<string, unknown>;
      return { check, ok: true, code: r.code, json, text: "" };
    } catch {
      // not JSON: fall through to the words
    }
  }
  const text = (r.stderr.trim() || r.stdout.trim() || `Assay stopped with code ${r.code}.`).slice(0, 4000);
  return { check, ok: false, code: r.code, text };
}

function firstLine(s: string): string {
  return (s.split(/\r?\n/).find((l) => l.trim()) ?? "").trim().slice(0, 400);
}

/** One line for `dx runs` and the PR proof. */
export function summaryLine(r: AssayResult): string {
  if (r.missing) return "Assay isn't installed";
  if (r.needs) return `needs ${r.needs.command}`;
  if (r.timedOut) return "timed out";
  const j = r.json;
  if (!j) return r.text.split(/\r?\n/)[0].slice(0, 160);
  const schema = String(j.schema ?? "");
  if (schema.startsWith("assay.test")) return `${j.passed ?? 0} passed, ${j.failed ?? 0} failed`;
  if (schema.startsWith("assay.try")) return String(j.verdict ?? "done");
  const findings = Array.isArray(j.findings) ? j.findings.length : undefined;
  return findings === undefined ? "done" : `${findings} finding${findings === 1 ? "" : "s"}`;
}

// ----------------------------------------------------------------------------- what dx recorded, for Assay

/**
 * A minimal HAR from the requests and pages dx recorded: the method, the address without its query
 * (values never leave dx), the status and whether it was a page or a call. It is the way Assay
 * learns an app's endpoints without being given a recording of its own.
 */
export function harFromActivity(events: ActivityEvent[]): { log: { version: string; creator: { name: string; version: string }; entries: unknown[] } } {
  const seen = new Set<string>();
  const entries: unknown[] = [];
  for (const e of events) {
    if ((e.type !== "request" && e.type !== "page") || !e.url) continue;
    let u: URL;
    try {
      u = new URL(e.url, "http://localhost");
    } catch {
      continue;
    }
    const method = e.type === "page" ? "GET" : (e.method ?? "GET").toUpperCase();
    const key = `${method} ${u.origin}${u.pathname}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({
      request: { method, url: `${u.origin}${u.pathname}` },
      response: { status: e.status ?? 200, content: { mimeType: e.type === "page" ? "text/html" : (e.responseHeaders?.["content-type"] ?? "application/json").split(";")[0] } },
      _resourceType: e.type === "page" ? "document" : "xhr",
    });
    if (entries.length >= 2000) break;
  }
  return { log: { version: "1.2", creator: { name: "dx", version: "1" }, entries } };
}

/** Writes the HAR to a temp file of dx's own for one call to Assay, and removes it after. */
export async function withHar<T>(events: ActivityEvent[], fn: (file: string | undefined) => Promise<T>): Promise<T> {
  const har = harFromActivity(events);
  if (!har.log.entries.length) return fn(undefined);
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "dx-har-"));
  const file = path.join(folder, "recorded.har");
  try {
    fs.writeFileSync(file, JSON.stringify(har), { mode: 0o600 });
    return await fn(file);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

// ----------------------------------------------------------------------------- the answer in words

const asList = (v: unknown): Array<Record<string, unknown>> => (Array.isArray(v) ? (v.filter((x) => x && typeof x === "object") as Array<Record<string, unknown>>) : []);
const clip = (v: unknown, n: number): string => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

/** Assay's answer as short lines for an agent or a proof: the verdict, then at most `max` items. */
export function describeAssay(r: AssayResult, max = 10): string {
  if (r.missing) return `Assay isn't installed. Get it at ${ASSAY_URL}`;
  if (r.needs) return `${r.needs.why} A person has to allow it, once, in a terminal: ${r.needs.command}`;
  if (r.timedOut) return "Assay didn't finish in time.";
  const j = r.json;
  if (!j) return r.text;
  const schema = String(j.schema ?? "");
  const lines: string[] = [];
  const more = (n: number, total: number) => (total > n ? [`…and ${total - n} more (run it in a terminal for all of them).`] : []);
  if (schema.startsWith("assay.test")) {
    const where = j.where === "here" ? " in the project's own folder" : "";
    lines.push(`${clip(j.name, 60)}: ${j.ok ? "tests pass" : "tests fail"}${where} (${j.passed ?? "?"} passed, ${j.failed ?? "?"} failed, ${j.secs}s, ${clip(j.command, 80)})`);
    const failures = asList(j.failures);
    for (const f of failures.slice(0, max)) lines.push(`- ${clip(f.name, 120)}${f.file ? ` (${f.file}${f.line ? `:${f.line}` : ""})` : ""}: ${clip(f.message, 200)}${f.expected !== undefined ? ` — expected ${clip(f.expected, 60)}, got ${clip(f.actual, 60)}` : ""}`);
    lines.push(...more(max, failures.length));
    if (!failures.length && !j.ok && Array.isArray(j.outputTail)) lines.push(...(j.outputTail as string[]).slice(-8).map((l) => `  ${clip(l, 200)}`));
    const cov = j.coverage as Record<string, unknown> | undefined;
    if (cov) lines.push(`Coverage: ${cov.lines}% of lines${cov.note ? ` (${clip(cov.note, 80)})` : ""}. Least covered: ${asList(cov.files).slice(0, 5).map((f) => `${f.file} ${f.lines}%`).join(", ")}`);
    if (j.coverageNote) lines.push(clip(j.coverageNote, 240));
    for (const n of Array.isArray(j.notes) ? (j.notes as string[]).slice(0, 3) : []) lines.push(`Note: ${clip(n, 200)}`);
  } else if (schema.startsWith("assay.look")) {
    const look = (j.look ?? {}) as Record<string, unknown>;
    const v = (j.verdict ?? {}) as Record<string, unknown>;
    lines.push(`Pages${look.ran ? "" : " not opened"}: ${look.ran ? `${asList(look.pages).length || (Array.isArray(look.pages) ? look.pages.length : "?")} page(s), ${look.newProblems ?? 0} new problem(s)` : clip(look.reason, 200)}${v.headline ? `. ${clip(v.headline, 120)}` : ""}`);
    const findings = asList(j.findings);
    for (const f of findings.slice(0, max)) lines.push(`- [${f.severity}${f.tier ? `, ${f.tier}` : ""}] ${clip(f.title, 160)}${f.file ? ` (${f.file}${f.line ? `:${f.line}` : ""})` : ""}`);
    lines.push(...more(max, findings.length));
  } else if (schema.startsWith("assay.attack")) {
    const findings = asList(j.findings);
    lines.push(`Security pass on ${clip(j.url, 80)}: ${findings.length ? `${findings.length} finding(s)` : "nothing serious found"} (${j.requests} requests)`);
    for (const f of findings.slice(0, max)) lines.push(`- [${f.severity}, ${f.tier}] ${clip(f.title, 140)}: ${clip(f.proof, 160)}. ${clip(f.fix, 200)}${f.where ? ` (${f.where})` : ""}`);
    lines.push(...more(max, findings.length));
    for (const s of Array.isArray(j.skipped) ? (j.skipped as string[]).slice(0, 3) : []) lines.push(`Not tried: ${clip(s, 160)}`);
  } else if (schema.startsWith("assay.gremlins")) {
    const findings = asList(j.findings);
    lines.push(`Gremlins (seed ${j.seed}) on ${clip(j.url ?? j.commit, 80)}: ${j.actions} actions, ${findings.length ? `${findings.length} problem(s)` : "no problems"}${j.id ? `. Replay: assay gremlins replay ${j.id}` : ""}`);
    for (const f of findings.slice(0, max)) lines.push(`- [${f.kind}, ${f.severity}] ${clip(f.title, 100)}: ${clip(f.text, 160)} (after step ${f.step}${Number(f.count) > 1 ? `, ${f.count} times` : ""})`);
    lines.push(...more(max, findings.length));
  } else if (schema.startsWith("assay.try")) {
    const t = (j.target ?? {}) as Record<string, unknown>;
    lines.push(`${clip(t.name, 80)} ${clip(t.from, 20)} → ${clip(t.to, 20)}: ${j.verdict}`);
    for (const s of Array.isArray(j.summary) ? (j.summary as string[]).slice(0, max) : []) lines.push(`- ${clip(s, 240)}`);
  } else lines.push(clip(JSON.stringify(j), 600));
  return lines.filter((l) => l !== "").join("\n");
}
