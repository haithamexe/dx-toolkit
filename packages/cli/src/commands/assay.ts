import { parseArgs } from "node:util";
import { describeAssay, findProjects, loadConfig, readProject, scanProjects, type AssayCheck, type AssayResult, type AssayStatus, type Project } from "@dx/core";
import { ensureDashboard } from "@dx/web/link";
import type { Command } from "../command.js";
import { c, info, UsageError } from "../ui.js";

const CHECKS: AssayCheck[] = ["test", "look", "attack", "gremlins", "try"];

function resolve(query: string): Project {
  if (!query || query === ".") {
    const here = readProject(process.cwd());
    if (here) return here;
    throw new UsageError("Which project? Give its name, or run this inside its folder.");
  }
  const { match, candidates } = findProjects(query, scanProjects(loadConfig()));
  const project = match ?? (candidates.length === 1 ? candidates[0] : undefined);
  if (project) return project;
  throw new UsageError(candidates.length ? `Several projects match "${query}": ${candidates.slice(0, 8).map((p) => p.name).join(", ")}` : `No project matches "${query}".`);
}

const num = (v: string | undefined, name: string): number | undefined => {
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isInteger(n)) throw new UsageError(`${name} is a whole number.`);
  return n;
};

export const assayCommand: Command = {
  name: "assay",
  summary: "Run a check with Assay: tests, pages, the security pass, gremlins, trying an upgrade (Assay does the checking; dx hands it over)",
  usage: [
    "dx assay test [project] [--match \"name\"] [--coverage] [--copy]   the project's own tests, in its folder (--copy: the committed copy)",
    "dx assay look [project] [--range main..HEAD] [--pages /,/cart]    the pages in a browser, before and after",
    "dx assay attack [project] [--pages /,/cart]                       a security pass on the running app",
    "dx assay gremlins [project] [--actions 40] [--seed 7] [--pages /] random clicks and typing, with the steps to each crash",
    "dx assay try [project] --package react [--version 19]             an upgrade in a throwaway copy: what breaks, what changes",
    "",
    "Assay is a separate tool (https://github.com/haithamexe/assay); dx finds it on the PATH or in ASSAY_BIN and",
    "shows what it answers. Anything a person has to allow first (assay allow-run …) is shown as the command",
    "to run in a terminal: dx never allows it for you. Add --json for Assay's own answer.",
  ].join("\n"),
  async run(argv) {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        match: { type: "string" },
        coverage: { type: "boolean" },
        copy: { type: "boolean" },
        changed: { type: "boolean" },
        range: { type: "string" },
        pages: { type: "string", short: "p" },
        actions: { type: "string", short: "n" },
        seed: { type: "string" },
        package: { type: "string" },
        version: { type: "string" },
        json: { type: "boolean" },
      },
    });
    const check = positionals[0] as AssayCheck | undefined;
    if (!check || !CHECKS.includes(check)) throw new UsageError(`dx assay <${CHECKS.join("|")}> [project]  (dx assay --help for the flags)`);
    const project = resolve(positionals.slice(1).join(" "));
    const client = await ensureDashboard();

    const status = await client.get<{ status: AssayStatus }>("/api/assay");
    if (!status.status.installed) {
      console.log(`Assay isn't installed, so there is nothing to run the ${check} check with. Get it:`);
      console.log(c.dim(`  ${status.status.installUrl}`));
      for (const line of status.status.install) console.log(c.dim(`  ${line}`));
      return 1;
    }

    const body = {
      dir: project.dir,
      check,
      match: values.match,
      coverage: values.coverage,
      here: check === "test" ? !values.copy : undefined,
      changed: values.changed,
      range: values.range,
      pages: values.pages ? values.pages.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
      actions: num(values.actions, "--actions"),
      seed: num(values.seed, "--seed"),
      package: values.package,
      version: values.version,
    };
    let job = await client.post<{ id: string; step: string; finishedAt?: string; error?: string; result?: AssayResult }>("/api/assay/run", body);
    let said = "";
    while (!job.finishedAt) {
      if (job.step !== said && !values.json) process.stderr.write(c.dim(`  ${job.step}\n`));
      said = job.step;
      await new Promise((r) => setTimeout(r, 1000));
      job = await client.get(`/api/assay/job?id=${job.id}`);
    }
    if (job.error || !job.result) throw new Error(job.error ?? "Assay didn't answer.");
    const r = job.result;
    if (values.json) {
      console.log(JSON.stringify(r.json ?? { check: r.check, ok: r.ok, text: r.text, needs: r.needs }, null, 2));
      return r.code > 0 ? r.code : r.ok ? 0 : 1;
    }
    console.log(describeAssay(r, 15));
    if (r.needs) {
      info("Run that in a terminal, in the project's folder, and then run this again.");
      return 1;
    }
    return r.ok ? (r.code > 0 ? r.code : 0) : 1;
  },
};
