import crypto from "node:crypto";
import {
  assayArgs,
  assayStatus,
  AssayInputError,
  readActivity,
  runAssay,
  withHar,
  type AssayCheck,
  type AssayInput,
  type AssayResult,
  type AssayStatus,
  type Project,
} from "@dx/core";
import { HttpError, knownProject, type ApiRequest } from "./api.js";
import { readyUrl, waitFor } from "./bugreplay.js";
import { devServer, startDevServer } from "./dev.js";
import { trimJobs } from "./jobs.js";

/**
 * Checks by Assay. dx runs a project; checking it (tests, how pages look and behave, the security
 * pass, random clicking, trying an upgrade) is Assay's job, so these routes only hand a check to
 * Assay when it is installed and show what it answered. Every route takes a known project's `dir`.
 * What each run is given is built by core's `assayArgs` from checked values; nothing here can turn
 * on what a person has to allow (`assay allow-run …`): when Assay asks for one, the job carries
 * that command to be shown, and it is never run from here.
 */

const CHECKS: AssayCheck[] = ["test", "look", "attack", "gremlins", "try"];

export interface AssayJob {
  id: string;
  dir: string;
  project: string;
  check: AssayCheck;
  phase: "starting" | "waiting" | "running" | "done" | "failed" | "stopped";
  step: string;
  startedAt: string;
  finishedAt?: string;
  result?: AssayResult;
  error?: string;
}

const jobs = new Map<string, AssayJob & { abort: AbortController }>();

function view(j: AssayJob & { abort?: AbortController }): AssayJob {
  const { abort: _abort, ...rest } = j;
  return rest;
}

function newJob(check: AssayCheck, project: Project): AssayJob & { abort: AbortController } {
  const running = [...jobs.values()].find((j) => j.check === check && j.dir === project.dir && !j.finishedAt);
  if (running) throw new HttpError(409, `${check} is already running for ${project.name}.`);
  const job = { id: crypto.randomBytes(8).toString("hex"), dir: project.dir, project: project.name, check, phase: "starting" as const, step: "Starting Assay", startedAt: new Date().toISOString(), abort: new AbortController() };
  jobs.set(job.id, job);
  trimJobs(jobs, 30, (j) => !!j.finishedAt);
  return job;
}

/** The project's dev server on this computer, started when it isn't running (attack and gremlins go through a running app). */
async function appAddress(project: Project, job: AssayJob): Promise<string> {
  const running = devServer(project.dir);
  if (!running || (running.status !== "starting" && running.status !== "ready")) startDevServer(project, "dashboard");
  job.phase = "waiting";
  job.step = "Waiting for the dev server";
  const url = await waitFor(3 * 60_000, () => readyUrl(devServer(project.dir), job as never));
  return new URL(url).origin;
}

const str = (v: unknown, max = 300): string | undefined => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const list = (v: unknown, max: number): string[] | undefined => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max) : undefined);

/** What the page may give Assay for each check; everything else is dropped, and core checks what is left. */
export function inputFor(check: AssayCheck, dir: string, body: Record<string, unknown>): AssayInput {
  const input: AssayInput = { dir };
  if (check === "test") {
    input.match = str(body.match, 200);
    input.files = list(body.files, 40);
    input.coverage = body.coverage === true;
    // dx tests what is being worked on: the project's own folder, uncommitted work included.
    // Assay asks for its own yes for that (`assay allow-run --here`) and dx shows the command.
    input.here = body.here !== false;
    input.changed = input.here && body.changed === true;
  } else if (check === "look") {
    input.range = str(body.range, 100);
    input.pages = list(body.pages, 8);
  } else if (check === "attack") {
    input.pages = list(body.pages, 8);
  } else if (check === "gremlins") {
    input.actions = num(body.actions);
    input.seed = num(body.seed);
    input.pages = list(body.pages, 1);
  } else {
    input.package = str(body.package, 214);
    input.version = str(body.version, 60);
    input.pages = list(body.pages, 8);
  }
  return input;
}

async function execute(job: AssayJob & { abort: AbortController }, project: Project, input: AssayInput): Promise<void> {
  try {
    if (job.check === "attack" || job.check === "gremlins") input.url = await appAddress(project, job);
    job.phase = "running";
    job.step = job.check === "test" ? "Assay is running the tests" : `Assay is running ${job.check}`;
    const run = (har?: string): Promise<AssayResult> => runAssay(job.check, { ...input, har }, { signal: job.abort.signal, source: "dashboard", project: project.name });
    job.result = job.check === "attack" ? await withHar(readActivity({ dir: project.dir, limit: 2000 }), run) : await run();
    job.phase = job.abort.signal.aborted ? "stopped" : "done";
  } catch (err) {
    job.phase = "failed";
    job.error = (err as Error).message.split("\n")[0];
  } finally {
    job.finishedAt = new Date().toISOString();
  }
}

export const assayRoutes: Record<string, (req: ApiRequest) => unknown> = {
  "GET /api/assay": async (req: ApiRequest) => {
    const status: AssayStatus = await assayStatus();
    const dir = req.query.get("dir");
    const mine = dir ? [...jobs.values()].filter((j) => j.dir === knownProject(dir).dir).map(view) : [];
    const latest: Partial<Record<AssayCheck, AssayJob>> = {};
    for (const c of CHECKS) latest[c] = mine.filter((j) => j.check === c).at(-1);
    return { status, latest };
  },
  "POST /api/assay/run": async (req: ApiRequest) => {
    const project = knownProject(req.body.dir);
    const check = req.body.check as AssayCheck;
    if (!CHECKS.includes(check)) throw new HttpError(400, `The check is one of ${CHECKS.join(", ")}.`);
    let input: AssayInput;
    try {
      input = inputFor(check, project.dir, req.body);
      // Checked now, so a bad value is an answer to this request and not a failure later.
      const probe: AssayInput = { ...input, url: check === "attack" || check === "gremlins" ? "http://localhost:1" : undefined };
      assayArgs(check, probe);
    } catch (err) {
      if (err instanceof AssayInputError) throw new HttpError(400, err.message);
      throw err;
    }
    const status = await assayStatus();
    if (!status.installed) throw new HttpError(409, `Assay isn't installed. Get it at ${status.installUrl}`);
    const job = newJob(check, project);
    void execute(job, project, input);
    return view(job);
  },
  "GET /api/assay/job": (req: ApiRequest) => {
    const job = jobs.get(String(req.query.get("id") ?? ""));
    if (!job) throw new HttpError(404, "That run isn't here any more (runs are kept until the dashboard restarts).");
    knownProject(job.dir);
    return view(job);
  },
  "POST /api/assay/job/stop": (req: ApiRequest) => {
    const job = jobs.get(String(req.body.id ?? ""));
    if (!job) throw new HttpError(404, "That run isn't here any more.");
    knownProject(job.dir);
    job.abort.abort();
    job.step = "Stopping";
    return view(job);
  },
};
