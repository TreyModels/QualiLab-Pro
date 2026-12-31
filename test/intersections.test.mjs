import assert from "node:assert/strict";
import { intersect } from "../src/pairs.js";
import { indexEvidence, issue, makeFinding, inspect } from "../src/evidence.js";
import { validate } from "../src/model.js";
let seed = 623114;
function int(n) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * n);
}
const gen = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
for (let i = 0; i < 500; i++) {
  const docs = gen(6, (j) => ({
    id: "d" + j,
    title: "D" + j,
    content: "1234567890".repeat(5),
  }));
  const codes = gen(5, (j) => ({
    id: "c" + j,
    name: "C" + j,
    color: "#442233",
  }));
  const cases = gen(5, (j) => ({
    id: "case" + j,
    name: "case" + j,
    docIds: docs.filter(() => int(2)).map((d) => d.id),
    attrs: { site: j % 2 ? "N" : "S" },
  }));
  const spans = gen(int(60), (j) => {
    let start = int(45);
    return {
      start,
      end: start + 1 + int(5),
      id: "s" + j,
      docId: docs[int(6)].id,
      codeId: codes[int(5)].id,
    };
  });
  const p = { codes, docs, cases, spans };
  const scope = docs.filter(() => int(4));
  const valid = new Set(scope.map((d) => d.id));
  const selected = spans.filter((s) => valid.has(s.docId));
  const a = codes[int(5)].id,
    b = codes[int(5)].id;
  for (const mode of ["source", "overlap", "case"]) {
    const result = intersect(p, scope, mode, "site", "vN");
    const sets =
      mode === "case"
        ? cases.filter((c) => c.attrs.site === "N").map((c) => c.docIds)
        : scope.map((d) => [d.id]);
    const expected = sets.filter((ids) => {
      const xs = selected.filter(
        (s) => s.codeId === a && ids.includes(s.docId),
      );
      const ys = selected.filter(
        (s) => s.codeId === b && ids.includes(s.docId),
      );
      return mode === "overlap"
        ? xs.some((x) =>
            ys.some((y) => Math.min(x.end, y.end) > Math.max(x.start, y.start)),
          )
        : xs.length && ys.length;
    }).length;
    assert.equal(result.get(a, b), expected);
    assert.equal(result.get(b, a, true).length, expected);
  }
  const f = makeFinding("An account"),
    index = indexEvidence(p);
  f.evidence = spans
    .slice(0, 20)
    .map((s) =>
      index.cite(
        s.id,
        ["support", "challenge", "context"][int(3)],
        "Part of a test",
      ),
    );
  const stats = inspect(f, index);
  for (const source of stats.sources)
    for (const key of ["support", "challenge"]) {
      const brute = new Set(
        f.evidence
          .filter((e) => e.docId !== source.id && e.stance === key)
          .map((e) => e.docId),
      );
      assert.equal(
        key === "support" ? source.withoutSupport : source.withoutChallenge,
        brute.size,
      );
    }
  if (i === 0) {
    assert.ok(f.evidence.length);
    const e = f.evidence[0];
    assert.equal(issue(e, index), "");
    assert.equal(issue({ ...e, path: "Previous" }, index), "Code changed");
    assert.equal(issue({ ...e, source: "Original" }, index), "Source renamed");
    assert.throws(() =>
      validate({
        ...p,
        findings: [{ ...f, evidence: [{ ...e, stance: "unknown" }] }],
      }),
    );
    assert.throws(() =>
      validate({ ...p, findings: [{ ...f, evidence: [e, e] }] }),
    );
    assert.throws(() =>
      validate({
        ...p,
        findings: [
          { ...f, evidence: [{ ...e, quote: "an invalid range length" }] },
        ],
      }),
    );
  }
}
console.log(
  "500 seeded datasets passed. Shared sources, cases, overlaps and one-source exclusions were checked against direct enumeration.",
);
