import assert from "node:assert/strict";
import { test } from "node:test";

const { qrMatrix, qrPath, PERF_INIT, PERF_READ, A11Y_AUDIT } = await import("../index.js");

test("QR codes: the size of the version, finder patterns in three corners, a path to draw", () => {
  const m = qrMatrix("http://192.168.1.23:54321/__dx/phone?c=0123456789abcdef0123456789abcdef");
  assert.equal(m.length, 37, "version 5");
  const finder = (r: number, c: number) => [0, 6].every((d) => m[r + d][c] && m[r][c + d]) && m[r + 3][c + 3] && !m[r + 1][c + 1];
  assert.ok(finder(0, 0) && finder(0, m.length - 7) && finder(m.length - 7, 0));
  assert.equal(m[m.length - 8][8], true, "the dark module");
  assert.equal(qrMatrix("hi").length, 21);
  assert.equal(qrMatrix("y".repeat(210)).length, 57, "version 10");
  assert.throws(() => qrMatrix("z".repeat(300)), /Too long/);
  const p = qrPath(qrMatrix("hi"));
  assert.equal(p.size, 29);
  assert.match(p.d, /^M\d+ \d+h1v1h-1z/);
});

test("the measuring scripts that site checks use are still there", () => {
  for (const script of [PERF_INIT, PERF_READ, A11Y_AUDIT]) assert.doesNotThrow(() => new Function(`return ${script}`));
});
