import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  matchRatings,
  summarize,
  intervalCounts,
  statistics,
} from "../src/compare.js";
const p = JSON.parse(
  readFileSync(new URL("cases.json", import.meta.url), "utf8"),
);
const fresh = summarize(p, p.docs, false);
assert.equal(fresh.rated, 23);
assert.equal(fresh.pct.toFixed(1), "56.5");
assert.equal(fresh.kappa.toFixed(2), "0.05");
assert.equal(fresh.alpha.toFixed(2), "0.06");
assert.equal(fresh.rows.at(-1).pct, null);
const a = structuredClone(p);
a.docs[1] = { ...p.docs[0], id: "d1" };
const b = { ...p, docs: [p.docs[0]], spans: p.spans.slice(0, 2) };
const compare = matchRatings(a, b);
assert.equal(Object.keys(compare.values).length, 5);
assert.equal(Object.keys(matchRatings(a, b, [a.docs[1]]).values).length, 0);
assert.equal(
  Object.keys(
    matchRatings(a, { ...b, docs: [{ ...b.docs[0], id: "independent" }] })
      .values,
  ).length,
  0,
);
assert.equal(
  Object.keys(
    matchRatings(p, {
      ...p,
      docs: p.docs.map((d) => ({ ...d, id: "new" + d.id })),
    }).values,
  ).length,
  35,
);
const colliding = {
  ...p,
  codes: [
    ...p.codes,
    { ...p.codes[0], name: "One", id: "a1" },
    { ...p.codes[0], name: "One", id: "a2" },
  ],
};
assert.equal(
  Object.keys(
    matchRatings(colliding, {
      ...p,
      codes: [...p.codes, { ...p.codes[0], name: "One", id: "a3" }],
    }).values,
  ).length,
  35,
);
const same = matchRatings(p, p);
const exact = summarize(
  { ...p, coderB: same.values, coderBRanges: same.intervals },
  p.docs,
  true,
);
assert.equal(exact.n, p.docs.reduce((n, d) => n + d.content.length, 0) * 5);
assert.equal(exact.pct, 100);
assert.equal(exact.kappa, 1);
assert.equal(exact.alpha, 1);
assert.equal(statistics([0, 0, 0, 99]).kappa, null);
assert.equal(statistics([0, 0, 0, 99]).alpha, null);
assert.equal(statistics([0, 0, 0, 0]).pct, null);
assert.deepEqual(
  intervalCounts(
    [
      [0, 2],
      [2, 5],
      [1, 3],
    ],
    [[2, 7]],
    10,
  ),
  [3, 2, 2, 3],
);
let seed = 711;
const random = (n) => (seed = (seed * 16807) % 2147483647) % n;
for (let i = 0; i < 1000; i++) {
  const len = 1 + random(70);
  const gen = () =>
    Array.from({ length: random(9) }, () => {
      const s = random(len);
      return [s, s + 1 + random(len - s)];
    });
  const l = gen(),
    r = gen(),
    counts = [0, 0, 0, 0];
  for (let j = 0; j < len; j++) {
    const covered = (arr) => arr.some(([a, b]) => a <= j && j < b);
    counts[(covered(l) ? 0 : 2) + (covered(r) ? 0 : 1)]++;
  }
  assert.deepEqual(intervalCounts(l, r, len), counts);
  const s = statistics(counts),
    po = (counts[0] + counts[3]) / len,
    pa = (counts[0] + counts[1]) / len,
    pb = (counts[0] + counts[2]) / len;
  const pe = pa * pb + (1 - pa) * (1 - pb);
  assert.ok(
    pe === 1
      ? s.kappa === null
      : Math.abs(s.kappa - (po - pe) / (1 - pe)) < 1e-9,
  );
  const yes = counts[0] * 2 + counts[1] + counts[2],
    no = len * 2 - yes;
  const de = (2 * yes * no) / (2 * len * (2 * len - 1));
  assert.ok(
    !de ? s.alpha === null : Math.abs(s.alpha - (1 - (1 - po) / de)) < 1e-9,
  );
}
console.log(
  "PASS fixed fixture, missing ratings, constant results, exact scopes, ambiguous matches, 1000 interval unions with independent per-unit kappa and alpha checks.",
);
