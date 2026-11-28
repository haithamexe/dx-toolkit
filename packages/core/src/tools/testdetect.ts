import fs from "node:fs";
import path from "node:path";

/**
 * Which test framework a project uses, from its files alone (nothing is run). dx does not run
 * tests itself any more (Assay does); this is only for saying "this project has tests" in the
 * tour, the agent note and `dx_verify`.
 */

export type TestFramework = "vitest" | "jest" | "node" | "pytest" | "go" | "script";

function read(file: string): string {
  try {
    return fs.readFileSync(file, "utf8");
  } catch {
    return "";
  }
}

function readJson<T>(file: string): T | undefined {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return undefined;
  }
}

/** Which framework a project tests with, from its dependencies and test script. */
export function detectTestFramework(dir: string): { framework: TestFramework; script?: string } | undefined {
  const pkg = readJson<{ scripts?: Record<string, string>; dependencies?: Record<string, string>; devDependencies?: Record<string, string> }>(path.join(dir, "package.json"));
  if (pkg) {
    const script = pkg.scripts?.test;
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    const has = (name: string) => name in deps || new RegExp(`\b${name}\b`).test(script ?? "");
    if (has("vitest")) return { framework: "vitest", script };
    if (has("jest")) return { framework: "jest", script };
    if (script && /\bnode\b[^&|;]*--test\b/.test(script)) return { framework: "node", script };
    if (script && !/no test specified/.test(script)) return { framework: "script", script };
  }
  const exists = (f: string) => fs.existsSync(path.join(dir, f));
  if (exists("pytest.ini") || exists("conftest.py") || exists("pyproject.toml") || (exists("tests") && fs.readdirSync(path.join(dir, "tests")).some((f) => /^test_.*\.py$/.test(f)))) {
    if (exists("pytest.ini") || exists("conftest.py") || /pytest/.test(read(path.join(dir, "pyproject.toml")) + read(path.join(dir, "requirements.txt")) + read(path.join(dir, "requirements-dev.txt")))) return { framework: "pytest" };
  }
  if (exists("go.mod")) return { framework: "go" };
  return undefined;
}
