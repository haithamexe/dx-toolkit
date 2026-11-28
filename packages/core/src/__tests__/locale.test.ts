import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

// The live language switch: the setting takes flags only, and the page script that makes text
// longer and accented. (Checking pages for cut-off text and text no translation file has is
// Assay's job, through `assay look`.) Temp folders only.
const home = fs.mkdtempSync(path.join(os.tmpdir(), "dx-locale-home-"));
process.env.DX_HOME = home;
const { PSEUDO_SCRIPT } = await import("../tools/locale.js");
const { cleanChaos } = await import("../tools/chaos.js");

after(() => {
  fs.rmSync(home, { recursive: true, force: true });
});

test("the setting takes flags only, and off clears it", () => {
  assert.deepEqual(cleanChaos({ locale: { pseudo: true, rtl: "yes", extra: 1 } }), { locale: { pseudo: true } });
  assert.deepEqual(cleanChaos({ locale: { rtl: true } }), { locale: { rtl: true } });
  assert.deepEqual(cleanChaos({ locale: null }), { locale: undefined });
  assert.deepEqual(cleanChaos({ locale: { pseudo: false } }), { locale: undefined });
  assert.throws(() => cleanChaos({ locale: "rtl" }));
});

test("the page script makes text longer and accented, and leaves data alone", () => {
  // The script's own pseudo() through a stand-in window.
  const win: Record<string, unknown> = { __dxLocale: { manual: true } };
  new Function("window", "document", PSEUDO_SCRIPT)(win, { readyState: "loading" });
  const pseudo = (win.__dxPseudo as { pseudo: (s: string) => string }).pseudo;
  const out = pseudo("Save");
  assert.match(out, /^\[Šàṽé ~+\]$/);
  assert.ok(out.length >= "Save".length * 2);
  assert.equal(pseudo("  Orders "), `  ${pseudo("Orders")} `);
  assert.equal(pseudo("42"), "42");
  assert.equal(pseudo("ada@example.com"), "ada@example.com");
});
