import { trimJobs } from "./jobs.js";
import crypto from "node:crypto";
import {
  CHAOS_FAULTS,
  CHAOS_LEVELS,
  ChaosError,
  chaosReport,
  findGraveyard,
  loadChaos,
  PHONE,
  probeEnv,
  readActivity,
  recordRun,
  setChaos,
  type EnvProbe,
  type Project,
} from "@dx/core";
import { flushActivity } from "./activity.js";
import { HttpError, knownProject, type ApiRequest } from "./api.js";
import { restartChaosCount } from "./chaos.js";
import { dxBrowserStatus, setDxBrowserPhone } from "./dxbrowser.js";

/**
 * The Chaos page: Chaos mode's settings and report, the fake clock, the weak phone, the live
 * language switch, one missing .env value at a time and the endpoint graveyard. (Gremlins, the
 * security pass, comparing versions, the translation check and trying an upgrade are Assay's:
 * see assayapi.ts.) Every route takes a known project's dir; the commands are the project's own.
 */

export type JobKind = "env";

export interface ChaosJob {
  id: string;
  kind: JobKind;
  dir: string;
  project: string;
  phase: "starting" | "setting-up" | "waiting" | "running" | "done" | "failed" | "stopped";
  step: string;
  done: number;
  total: number;
  startedAt: string;
  finishedAt?: string;
  error?: string;
  result?: EnvProbe;
}

const jobs = new Map<string, ChaosJob & { abort: AbortController }>();

function view(j: ChaosJob & { abort?: AbortController }): ChaosJob {
  const { abort: _abort, ...rest } = j;
  return rest;
}

function newJob(kind: JobKind, project: Project, step: string): ChaosJob & { abort: AbortController } {
  const running = [...jobs.values()].find((j) => j.kind === kind && j.dir === project.dir && !j.finishedAt);
  if (running) throw new HttpError(409, `One is already running for ${project.name}. Stop it first, or wait for it.`);
  const job = { id: crypto.randomBytes(8).toString("hex"), kind, dir: project.dir, project: project.name, phase: "starting" as const, step, done: 0, total: 0, startedAt: new Date().toISOString(), abort: new AbortController() };
  jobs.set(job.id, job);
  trimJobs(jobs, 30, (j) => !!j.finishedAt);
  return job;
}

function finish(job: ChaosJob & { abort: AbortController }, err?: Error): void {
  if (err) {
    job.phase = "failed";
    job.error = err.message.split("\n")[0];
  } else job.phase = job.abort.signal.aborted ? "stopped" : "done";
  job.finishedAt = new Date().toISOString();
}

function clampInt(v: unknown, min: number, max: number, dflt: number): number {
  const n = Number(v);
  return v === undefined || v === null || v === "" || !Number.isFinite(n) ? dflt : Math.min(max, Math.max(min, Math.round(n)));
}

export const chaosRoutes: Record<string, (req: ApiRequest) => unknown> = {
  "GET /api/chaos": (req) => {
    const project = knownProject(req.query.get("dir"), { site: true });
    const config = loadChaos(project.dir, project.name);
    const mine = [...jobs.values()].filter((j) => j.dir === project.dir).map(view);
    const latest = (kind: JobKind) => mine.filter((j) => j.kind === kind).at(-1);
    return {
      config,
      levels: Object.entries(CHAOS_LEVELS).map(([id, l]) => ({ id, name: l.name, about: l.about, faults: Object.keys(l.odds) })),
      faults: CHAOS_FAULTS,
      phone: { ...PHONE, browser: dxBrowserStatus() },
      jobs: { env: latest("env") },
    };
  },

  "POST /api/chaos": async (req) => {
    const project = knownProject(req.body.dir, { site: true });
    const patch: Record<string, unknown> = {};
    for (const k of ["on", "level", "faults", "seed", "paths", "clock", "phone", "locale", "restart"]) if (req.body[k] !== undefined) patch[k] = req.body[k];
    let config;
    try {
      config = setChaos(project.dir, project.name, patch);
    } catch (err) {
      if (err instanceof ChaosError) throw new HttpError(400, err.message);
      throw err;
    }
    if (patch.restart || patch.seed !== undefined || patch.on === true) restartChaosCount(project.dir);
    if (patch.phone !== undefined) await setDxBrowserPhone(config.phone === true);
    const said: string[] = [];
    if (patch.on !== undefined) said.push(config.on ? `chaos on (${CHAOS_LEVELS[config.level].name}, #${config.seed})` : "chaos off");
    if (patch.clock !== undefined) said.push(config.clock ? `clock ${config.clock.at ?? "now"}${config.clock.timeZone ? ` in ${config.clock.timeZone}` : ""}` : "real clock");
    if (patch.phone !== undefined) said.push(config.phone ? "weak phone on" : "weak phone off");
    if (patch.locale !== undefined) said.push(config.locale ? [config.locale.pseudo ? "pseudo text" : "", config.locale.rtl ? "right to left" : ""].filter(Boolean).join(" and ") + " on" : "languages back to normal");
    recordRun("chaos", true, `${project.name}: ${said.join(", ") || "settings changed"}`, "web", { project: project.name });
    return config;
  },

  "GET /api/chaos/report": (req) => {
    const project = knownProject(req.query.get("dir"), { site: true });
    const config = loadChaos(project.dir, project.name);
    flushActivity();
    const since = config.startedAt ? new Date(config.startedAt) : new Date(Date.now() - 3_600_000);
    return chaosReport(readActivity({ dir: project.dir, since, limit: 20_000 }), since.toISOString());
  },

  // ------------------------------------------------------------ jobs
  "GET /api/chaos/job": (req) => {
    const job = jobs.get(String(req.query.get("id") ?? ""));
    if (!job) throw new HttpError(404, "That run isn't here any more (runs are kept until the dashboard restarts).");
    knownProject(job.dir);
    return view(job);
  },
  "POST /api/chaos/job/stop": (req) => {
    const job = jobs.get(String(req.body.id ?? ""));
    if (!job) throw new HttpError(404, "That run isn't here any more.");
    knownProject(job.dir);
    job.abort.abort();
    job.step = "Stopping after this step";
    return view(job);
  },

  "POST /api/chaos/env": (req) => {
    const project = knownProject(req.body.dir);
    const pagePath = typeof req.body.path === "string" && req.body.path.startsWith("/") && !req.body.path.startsWith("//") ? req.body.path.slice(0, 300) : "/";
    const job = newJob("env", project, "Starting the app as it is");
    void (async () => {
      job.phase = "running";
      const r = await probeEnv(project, { path: pagePath, signal: job.abort.signal, progress: (done, total, key) => ((job.done = done), (job.total = total), (job.step = done === 0 ? "Starting the app with every value" : `Without ${key}`)) });
      job.result = r;
      if (r.error) throw new Error(r.error);
      const bad = r.values.filter((v) => v.verdict === "crashes" || v.verdict === "breaks").length;
      job.step = `${bad} of ${r.values.length} value${r.values.length === 1 ? "" : "s"} matter${bad === 1 ? "s" : ""} when missing`;
      finish(job);
      recordRun("env-probe", true, `${project.name}: ${job.step}`, "web", { project: project.name });
    })().catch((err: Error) => {
      finish(job, err);
      recordRun("env-probe", false, `${project.name}: ${job.error}`, "web", { project: project.name });
    });
    return view(job);
  },

  "GET /api/chaos/graveyard": (req) => {
    const project = knownProject(req.query.get("dir"));
    flushActivity();
    return findGraveyard(project.dir, project.name, { days: clampInt(req.query.get("days"), 1, 90, 30) });
  },
};
