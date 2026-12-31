import { idMap, pathOf } from "./model.js";
export const modes = {
  source: "Shared sources",
  overlap: "Overlapping text",
  case: "Shared cases",
};
// Each matching source or case contributes at most one to a cell.
// For an overlap cell retain a concrete pair for the user to verify.
export function intersect(
  p,
  docs,
  mode = "source",
  attribute = "",
  level = "",
) {
  const byDoc = idMap(docs),
    codes = idMap(p.codes);
  const byId = new Map(),
    groups = [];
  function group(id, title) {
    const g = { id, title, refs: new Map() };
    groups.push(g);
    return g;
  }
  if (mode === "case") {
    for (const c of p.cases) {
      if (attribute && level && (c.attrs[attribute] || "") !== level.slice(1))
        continue;
      if (!c.docIds.some((id) => byDoc.has(id))) continue;
      const g = group(c.id, c.name);
      for (const id of c.docIds) {
        if (!byDoc.has(id)) continue;
        if (!byId.has(id)) byId.set(id, []);
        byId.get(id).push(g);
      }
    }
  } else for (const d of docs) byId.set(d.id, [group(d.id, d.title)]);
  for (const s of p.spans) {
    for (const g of byId.get(s.docId) || []) {
      if (!g.refs.has(s.codeId)) g.refs.set(s.codeId, []);
      g.refs.get(s.codeId).push(s);
    }
  }
  const names = new Map(p.codes.map((c) => [c.id, pathOf(c, codes)]));
  const locations = new Map(p.codes.map((c) => [c.id, []]));
  for (const g of groups)
    for (const [key, spans] of g.refs) {
      locations.get(key).push(g);
      spans.sort((a, b) => a.start - b.start || a.end - b.end);
    }
  function sample(g, a, b) {
    const x = g.refs.get(a),
      y = g.refs.get(b);
    if (!x || !y) return null;
    if (a === b) return [x[0]];
    if (mode !== "overlap") return [x[0], y[0]];
    let i = 0,
      j = 0;
    while (i < x.length && j < y.length) {
      const s = x[i],
        t = y[j];
      if (s.start < t.end && t.start < s.end) return [s, t];
      if (s.end <= t.start) i++;
      else j++;
    }
    return null;
  }
  function get(a, b, items = false) {
    const left = locations.get(a) || [],
      right = locations.get(b) || [];
    const pool = left.length < right.length ? left : right;
    let n = 0;
    const hits = [];
    for (const g of pool) {
      const pair = sample(g, a, b);
      if (pair) {
        n++;
        if (items) hits.push({ id: g.id, title: g.title, pair });
      }
    }
    return items ? hits : n;
  }
  const tabulate = (selection) => [
    [modes[mode] + " · direct codes", ...selection.map((c) => names.get(c.id))],
    ...selection.map((c) => [
      names.get(c.id),
      ...selection.map((b) => get(c.id, b.id)),
    ]),
  ];
  return { groups, names, locations, get, tabulate };
}
