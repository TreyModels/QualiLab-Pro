import {
  words,
  searchText,
  booleanQuery,
  matrix,
  validate,
  addSpans,
} from "../src/model.js";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const p = validate(
  JSON.parse(readFileSync(new URL("cases.json", import.meta.url), "utf8")),
);
let n = 0;
function check(label, v, expected) {
  assert.deepEqual(v, expected);
  console.log("PASS", label);
  n++;
}
check(
  "Three level hierarchy",
  matrix(p, p.docs, "parents")
    .table.slice(1)
    .map((r) => r.at(-1)),
  [5, 4, 0],
);
for (const k of ["role", "mode", "tenure"])
  check(
    k + " matrix total",
    matrix(p, p.docs, "all", k)
      .table.slice(1)
      .reduce((s, r) => s + r.at(-1), 0),
    9,
  );
check(
  "Direct totals",
  matrix(p, p.docs)
    .table.slice(1)
    .map((r) => r.at(-1)),
  [1, 3, 4, 1, 0],
);
for (const [op, d, ids] of [
  ["AND", 0, [0, 4, 5]],
  ["NOT", 0, [2, 3]],
  ["OR", 0, [0, 1, 2, 3, 4, 5]],
  ["NEAR", 120, [0, 4, 5]],
  ["OVERLAP", 0, [0]],
]) {
  check(
    "Boolean " + op,
    booleanQuery(p, p.docs, "c0", "c2", op, d).map((s) => s.docId),
    ids.map((i) => "d" + i),
  );
}
check(
  "Avoid matching same passage",
  booleanQuery(p, p.docs, "c0", "c0", "NEAR", 120),
  [],
);
for (const [text, whole, sensitive, count] of [
  ["Slack", true, true, 2],
  ["slack", true, false, 3],
  ["slack", false, false, 4],
  ["C++", true, false, 2],
  ["远程", true, false, 1],
  ["éléphant", true, false, 2],
]) {
  check(
    "Search " + text + " " + whole + " " + sensitive,
    searchText(p.docs, text, whole, sensitive).length,
    count,
  );
}
check(
  "Unicode words intact",
  words(p.docs, 2)
    .filter((t) => t.word === "éléphant")
    .map((t) => t.count),
  [2],
);
let seed = 27;
const random = (n) => (seed = (seed * 16807) % 2147483647) % n;
for (let i = 0; i < 100; i++) {
  const synthetic = { ...p, spans: [] };
  for (let j = 0; j < 30; j++) {
    const a = random(120);
    synthetic.spans.push({
      id: "x" + j,
      docId: "d0",
      codeId: "c" + (1 + random(2)),
      start: a,
      end: a + 1 + random(5),
    });
  }
  for (const [op, d] of [
    ["OVERLAP", 0],
    ["NEAR", 1],
    ["NEAR", 10],
  ]) {
    const keys = new Set();
    for (const a of synthetic.spans.filter((s) => s.codeId === "c1"))
      for (const b of synthetic.spans.filter((s) => s.codeId === "c2")) {
        const overlap = Math.min(a.end, b.end) - Math.max(a.start, b.start);
        if (op === "OVERLAP" ? overlap > 0 : overlap >= -d)
          keys.add(Math.min(a.start, b.start) + " " + Math.max(a.end, b.end));
      }
    const data = booleanQuery(synthetic, p.docs, "c1", "c2", op, d).map(
      (s) => s.start + " " + s.end,
    );
    assert.deepEqual([...keys].sort(), data.sort());
  }
}
console.log(
  n,
  "fixed model cases and 300 randomized Boolean query comparisons passed.",
);
