import {
  createDefaultProject,
  NEG_WORDS,
  POS_WORDS,
  STOP_WORDS,
} from "./sample.js";
import Papa from "papaparse";
export const uid = (prefix = "i") => prefix + "_" + crypto.randomUUID();
export const idMap = (arr) => new Map(arr.map((x) => [x.id, x]));
export const label = (d) => {
  const m = d.title.match(/^(P\d+)\s*[—–-]\s*(.+)/i);
  return m ? [m[1], m[2]] : ["", d.title];
};
export const blank = (name = "New study") => ({
  id: uid("proj"),
  name,
  docs: [],
  codes: [],
  memos: [],
  spans: [],
  relationships: [],
  mediaRegions: [],
  imageRegions: [],
  mediaTranscript: [],
  snapshots: [],
  coderB: {},
  nodePositions: {},
  updatedAt: Date.now(),
  queries: [],
  findings: [],
  sets: [],
  summaries: {},
  cases: [],
  log: [],
});
export function example() {
  return validate(createDefaultProject(uid("proj")));
}
export function requireData(ok, text = "Invalid QualiLab project.") {
  if (!ok) throw Error(text);
}
const okId = (id) =>
  typeof id === "string" &&
  /^[\w-]{1,140}$/.test(id) &&
  !(id in Object.prototype);
const text = (x) => typeof x === "string";
const validRange = (s, d) =>
  !!d &&
  Number.isInteger(s.start) &&
  Number.isInteger(s.end) &&
  s.start >= 0 &&
  s.end > s.start &&
  s.end <= d.content.length;
export function validate(raw, nested = false) {
  requireData(
    Array.isArray(raw?.docs) && Array.isArray(raw.codes),
    "Expected a QualiLab project with docs and codes.",
  );
  const p = { ...blank(), ...structuredClone(raw) };
  if (nested) p.snapshots = [];
  requireData(okId(p.id) && text(p.name));
  for (const k of [
    "docs",
    "codes",
    "spans",
    "memos",
    "relationships",
    "mediaRegions",
    "mediaTranscript",
    "imageRegions",
    "snapshots",
    "sets",
    "queries",
    "findings",
    "cases",
  ]) {
    const a = p[k];
    requireData(
      Array.isArray(a) &&
        a.every((x) => okId(x?.id)) &&
        idMap(a).size === a.length,
      "Missing or duplicate IDs in " + k,
    );
  }
  const docs = idMap(p.docs),
    codes = idMap(p.codes);
  for (const d of p.docs) {
    requireData(
      text(d.content) && text(d.title),
      "Missing source text or title",
    );
    // Preserve imported line endings exactly. Ranges use UTF-16 offsets into the source.
    for (const k of ["role", "tenure", "mode"]) d[k] = String(d[k] ?? "");
    d.attrs = attrs(d.attrs);
  }
  const guids = new Set();
  for (const c of p.codes) {
    if (
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(c.guid) ||
      guids.has(String(c.guid).toLowerCase())
    )
      c.guid = crypto.randomUUID();
    c.guid = String(c.guid).toLowerCase();
    guids.add(c.guid);
    requireData(
      text(c.name) && /^#[0-9a-f]{6}$/i.test(c.color),
      "Invalid code name or color",
    );
    c.desc = String(c.desc ?? "");
    if (!c.parentId) c.parentId = null;
    const seen = new Set();
    let q = c;
    while (q) {
      requireData(
        !seen.has(q) &&
          (!q.parentId || codes.has(q.parentId)) &&
          seen.size < 100,
        "Invalid code hierarchy",
      );
      seen.add(q);
      q = codes.get(q.parentId);
    }
  }
  for (const s of p.spans)
    requireData(
      validRange(s, docs.get(s.docId)) && codes.has(s.codeId),
      "Broken reference or invalid text range",
    );
  for (const m of p.memos) {
    requireData(text(m.title) && text(m.body), "Invalid memo");
    m.linkLabel = String(m.linkLabel || "Project");
    if (m.docId && !docs.has(m.docId)) m.docId = null;
    if (m.codeId && !codes.has(m.codeId)) m.codeId = null;
    if (!m.codeId && m.linkLabel.startsWith("Code: ")) {
      const found = p.codes.filter((c) => c.name === m.linkLabel.slice(6));
      if (found.length === 1) m.codeId = found[0].id;
    }
    if (m.docId && m.start != null)
      requireData(validRange(m, docs.get(m.docId)), "Invalid memo range");
  }
  for (const s of [...p.sets, ...p.cases]) {
    requireData(
      !docs.has(s.id) &&
        text(s.name) &&
        Array.isArray(s.docIds) &&
        s.docIds.every((x) => docs.has(x)) &&
        new Set(s.docIds).size === s.docIds.length,
      "Invalid source group",
    );
    s.attrs = attrs(s.attrs);
  }
  for (const q of p.queries)
    requireData(
      text(q.name) &&
        [
          "matrix",
          "intersections",
          "boolean",
          "kwic",
          "irr",
          "frequency",
        ].includes(q.type) &&
        q.params &&
        Object.values(q.params).every((x) =>
          ["string", "boolean", "number"].includes(typeof x),
        ),
      "Invalid saved query",
    );
  for (const r of p.relationships)
    requireData(
      codes.has(r.from) && codes.has(r.to) && text(r.label),
      "Invalid relationship",
    );
  for (const r of p.mediaRegions)
    requireData(
      codes.has(r.codeId) &&
        Number.isFinite(r.start) &&
        Number.isFinite(r.end) &&
        r.start >= 0 &&
        r.end > r.start &&
        (!p.duration || r.end <= p.duration + 0.05),
      "Invalid media range",
    );
  for (const r of p.mediaTranscript)
    requireData(
      Number.isFinite(r.time) &&
        r.time >= 0 &&
        (r.end == null || (Number.isFinite(r.end) && r.end > r.time)) &&
        text(r.text) &&
        text(r.speaker),
      "Invalid transcript entry",
    );
  for (const r of p.imageRegions)
    requireData(
      codes.has(r.codeId) &&
        [r.x, r.y, r.w, r.h].every(Number.isFinite) &&
        r.w > 0 &&
        r.h > 0 &&
        r.x >= 0 &&
        r.y >= 0 &&
        r.x + r.w <= 1.00001 &&
        r.y + r.h <= 1.00001,
      "Invalid image region",
    );
  for (const r of [...p.imageRegions, ...p.mediaRegions])
    r.note = String(r.note ?? "");
  if (p.imageName) p.imageName = String(p.imageName);
  if (p.mediaKey) p.mediaKey = String(p.mediaKey);
  requireData(
    !p.customImageDataUrl ||
      /^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(
        p.customImageDataUrl,
      ),
    "Invalid embedded image",
  );
  requireData(!p.duration || (Number.isFinite(p.duration) && p.duration > 0));
  if (p.mediaName) p.mediaName = String(p.mediaName);
  p.nodePositions = Object.fromEntries(
    Object.entries(p.nodePositions || {}).filter(
      ([id, r]) =>
        codes.has(id) && Number.isFinite(r?.x) && Number.isFinite(r?.y),
    ),
  );
  p.coderB = Object.fromEntries(
    Object.entries(p.coderB || {}).filter(
      ([id, v]) =>
        typeof v === "boolean" &&
        docs.has(id.split("|")[0]) &&
        codes.has(id.split("|")[1]),
    ),
  );
  p.coderBRanges = Object.fromEntries(
    Object.entries(p.coderBRanges || {}).filter(([k]) =>
      Object.hasOwn(p.coderB, k),
    ),
  );
  for (const [k, v] of Object.entries(p.coderBRanges))
    requireData(
      Array.isArray(v) &&
        v.every(
          (r) =>
            Array.isArray(r) &&
            r.length === 2 &&
            validRange({ start: r[0], end: r[1] }, docs.get(k.split("|")[0])),
        ),
      "Invalid coder B ranges",
    );
  p.summaries = attrs(p.summaries);
  requireData(
    Array.isArray(p.log) &&
      p.log.every((a) => text(a.action) && Number.isFinite(a.time)),
    "Invalid activity log",
  );
  for (const f of p.findings) {
    requireData(
      text(f.title) &&
        f.title.trim() &&
        text(f.body) &&
        Array.isArray(f.evidence) &&
        ["draft", "reviewed"].includes(f.state),
      "Invalid finding",
    );
    const seen = new Set();
    for (const e of f.evidence) {
      requireData(
        okId(e.spanId) &&
          !seen.has(e.spanId) &&
          okId(e.docId) &&
          okId(e.codeId) &&
          text(e.quote) &&
          e.quote.length &&
          text(e.source) &&
          text(e.path) &&
          text(e.note) &&
          ["support", "challenge", "context"].includes(e.stance) &&
          Number.isInteger(e.start) &&
          Number.isInteger(e.end) &&
          e.start >= 0 &&
          e.end - e.start === e.quote.length,
        "Invalid finding evidence",
      );
      seen.add(e.spanId);
    }
  }
  for (const sn of p.snapshots) {
    requireData(
      text(sn.label) &&
        text(sn.data) &&
        text(sn.time) &&
        Number.isInteger(sn.spanCount),
      "Invalid snapshot",
    );
    validate(JSON.parse(sn.data), true);
  }
  return p;
}
export const attrs = (a) =>
  Object.fromEntries(
    Object.entries(a || {})
      .filter(([k]) => !(k in Object.prototype))
      .map(([k, v]) => [k, String(v ?? "")]),
  );
export function descendants(codes, id) {
  const ids = new Set([id]);
  for (const key of ids)
    for (const c of codes) if (c.parentId === key) ids.add(c.id);
  return ids;
}
export function pathOf(c, codes) {
  let s = c.name;
  while (c.parentId) {
    c = codes.get(c.parentId);
    s = c.name + " › " + s;
  }
  return s;
}
export const rangeKey = (s) => [s.docId, s.start, s.end, s.codeId].join("|");
export function addSpans(p, items) {
  const seen = new Set(p.spans.map(rangeKey));
  let added = 0;
  for (const s of items)
    if (!seen.has(rangeKey(s))) {
      p.spans.push({ ...s, id: uid("s") });
      seen.add(rangeKey(s));
      added++;
    }
  return added;
}
export function removeCode(p, id, target = null) {
  const old = p.codes.find((c) => c.id === id);
  requireData(
    !target || !descendants(p.codes, id).has(target),
    "Select a code outside this branch.",
  );
  p.codes = p.codes.filter((c) => c.id !== id);
  for (const c of p.codes)
    if (c.parentId === id) c.parentId = target || old.parentId || null;
  for (const key of ["spans", "mediaRegions", "imageRegions", "memos"]) {
    if (target || key === "memos")
      p[key].forEach((s) => {
        if (s.codeId === id) {
          s.codeId = target;
          if (key === "memos")
            s.linkLabel = target
              ? "Code: " + p.codes.find((k) => k.id === target).name
              : "Former code · " + old.name;
        }
      });
    else p[key] = p[key].filter((s) => s.codeId !== id);
  }
  if (target) {
    const seen = new Set();
    p.spans = p.spans.filter(
      (s) => !seen.has(rangeKey(s)) && seen.add(rangeKey(s)),
    );
  }
  p.relationships = p.relationships
    .map((r) => ({
      ...r,
      from: r.from === id ? target : r.from,
      to: r.to === id ? target : r.to,
    }))
    .filter((r) => r.from && r.to && r.from !== r.to);
  for (const x of [...p.docs, ...p.cases]) {
    const k = x.id + "|" + id,
      k2 = x.id + "|" + target;
    if (target && p.summaries[k])
      p.summaries[k2] = [p.summaries[k2], p.summaries[k]]
        .filter(Boolean)
        .join("\n");
    delete p.summaries[k];
    delete p.coderB[k];
    delete p.coderBRanges?.[k];
    if (target) {
      delete p.coderB[k2];
      delete p.coderBRanges?.[k2];
    }
  }
  delete p.nodePositions[id];
  delete p.mobileNodePositions?.[id];
  p.queries = p.queries.filter(
    (q) => ![q.params.a, q.params.b, q.params.target].includes(id),
  );
}
export function removeDoc(p, id) {
  for (const f of p.findings) {
    const keep = f.evidence.filter((e) => e.docId !== id);
    if (keep.length !== f.evidence.length) {
      f.evidence = keep;
      f.state = "draft";
    }
  }
  p.docs = p.docs.filter((d) => d.id !== id);
  p.spans = p.spans.filter((s) => s.docId !== id);
  for (const m of p.memos)
    if (m.docId === id) {
      m.docId = m.start = m.end = null;
      m.linkLabel = "Former source · " + m.linkLabel;
    }
  for (const r of [...p.sets, ...p.cases])
    r.docIds = r.docIds.filter((d) => d !== id);
  for (const k of [p.coderB, p.summaries, p.coderBRanges || {}])
    for (const key of Object.keys(k))
      if (key.startsWith(id + "|")) delete k[key];
  p.queries = p.queries.filter((q) => q.params.scope !== "doc:" + id);
}
export function parseCSV(raw) {
  const { data, errors } = Papa.parse(raw.replace(/^\uFEFF/, ""), {
    skipEmptyLines: "greedy",
    delimiter: ",",
  });
  requireData(!errors.length, errors[0]?.message);
  const head = data[0]?.map((k) => k.trim()) || [],
    lower = head.map((k) => k.toLowerCase());
  const header = lower.includes("title") && lower.includes("content");
  if (header) {
    data.shift();
    requireData(
      new Set(lower).size === lower.length &&
        lower.every((k) => k && !(k in Object.prototype)),
      "Duplicate or missing header",
    );
  }
  requireData(data.length, "No data rows.");
  return data.map((row, i) => {
    const fields = ["title", "role", "mode", "tenure", "content"];
    const [title, role, mode, tenure, content] = header
      ? fields.map((k) => row[lower.indexOf(k)] ?? "")
      : row;
    requireData(
      row.length === (header ? head.length : 5) &&
        title?.trim() &&
        content?.trim(),
      "Check CSV row " +
        (i + (header ? 2 : 1)) +
        ". Use title, role, mode, tenure, content or a header with title and content.",
    );
    return {
      id: uid("doc"),
      title: title.trim(),
      role,
      mode,
      tenure,
      content,
      attrs: header
        ? Object.fromEntries(
            head
              .map((k, j) => [k, row[j]])
              .filter(([k]) => !fields.includes(k.toLowerCase())),
          )
        : {},
    };
  });
}
export function risDocs(raw) {
  const records = raw.split(/^ER\s*-.*/gm).filter((s) => s.trim());
  requireData(records.length, "No records");
  return records.map((row, i) => {
    const f = {};
    let last;
    for (const line of row.split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9]{2})\s*-\s*(.*)/);
      if (m) {
        last = m[1];
        f[last] = [f[last], m[2]].filter(Boolean).join(", ");
      } else if (last && line.trim()) f[last] += " " + line.trim();
    }
    requireData(f.TY || f.TI || f.T1 || f.AB, "Invalid RIS record " + (i + 1));
    return {
      id: uid("doc"),
      title: (f.TI || f.T1 || "Reference " + (i + 1)).trim(),
      role: f.AU || "Literature",
      mode: "Literature",
      tenure: f.PY || "",
      content: f.AB || f.N2 || row.trim(),
      attrs: f,
    };
  });
}
export function searchText(
  docs,
  term,
  whole = false,
  sensitive = false,
  limit = Infinity,
) {
  if (!term?.trim()) return [];
  const pattern = term.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const segmented =
    whole &&
    Intl.Segmenter &&
    /[\p{Script=Han}\p{Script=Thai}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(
      term,
    );
  const re = new RegExp(
    whole && !segmented
      ? "(?<![\\p{L}\\p{M}\\p{N}_])" + pattern + "(?![\\p{L}\\p{M}\\p{N}_])"
      : pattern,
    sensitive ? "gu" : "giu",
  );
  const out = [];
  for (const d of docs) {
    let boundaries;
    if (segmented) {
      boundaries = new Set([d.content.length]);
      for (const s of new Intl.Segmenter(undefined, {
        granularity: "word",
      }).segment(d.content))
        boundaries.add(s.index);
    }
    for (const m of d.content.matchAll(re)) {
      if (
        segmented &&
        (!boundaries.has(m.index) || !boundaries.has(m.index + m[0].length))
      )
        continue;
      out.push({ docId: d.id, start: m.index, end: m.index + m[0].length });
      if (out.length >= limit) return out;
    }
  }
  return out;
}
export function sentences(content) {
  const arr = Intl.Segmenter
    ? new Intl.Segmenter(undefined, { granularity: "sentence" }).segment(
        content,
      )
    : Array.from(content.matchAll(/[^.!?。！？\n]+[.!?。！？]?/gu), (m) => ({
        index: m.index,
        segment: m[0],
      }));
  const out = [];
  for (const m of arr) {
    const t = m.segment.trim();
    if (t) {
      const start = m.index + m.segment.indexOf(t);
      out.push({ start, end: start + t.length });
    }
  }
  return out;
}
export function sentiment(docs) {
  const out = [];
  for (const d of docs)
    for (const r of sentences(d.content)) {
      const str = d.content.slice(r.start, r.end);
      if (/^interviewer:/i.test(str)) continue;
      let score = 0;
      for (const w of str.toLowerCase().match(/[a-z]+/g) || [])
        score += Number(POS_WORDS.has(w)) - Number(NEG_WORDS.has(w));
      out.push({
        ...r,
        docId: d.id,
        label: score > 0 ? "Positive" : score < 0 ? "Negative" : "Neutral",
      });
    }
  return out;
}
export function words(docs, min = 3, stop = true) {
  const tokens = new Map(),
    seg = Intl.Segmenter
      ? new Intl.Segmenter(undefined, { granularity: "word" })
      : null;
  for (const d of docs) {
    const units = seg
      ? seg.segment(d.content)
      : Array.from(d.content.matchAll(/[\p{L}\p{N}_]+/gu), (m) => ({
          isWordLike: true,
          segment: m[0],
          index: m.index,
        }));
    for (const m of units)
      if (m.isWordLike) {
        const word = m.segment.toLowerCase();
        if ([...word].length < min || (stop && STOP_WORDS.has(word))) continue;
        const item = tokens.get(word) || { word, count: 0, docs: new Set() };
        item.count++;
        item.docs.add(d.id);
        tokens.set(word, item);
      }
  }
  return [...tokens.values()]
    .map((w) => ({
      ...w,
      n: w.docs.size,
      score: w.count * (1 + Math.log((docs.length + 1) / (w.docs.size + 1))),
    }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}
export function agreement(pairs) {
  const n = pairs.length;
  if (!n) return { n, pct: null, kappa: null, alpha: null };
  let a = 0,
    b = 0,
    match = 0;
  for (const [x, y] of pairs) {
    a += Number(x);
    b += Number(y);
    match += Number(x === y);
  }
  const obs = match / n,
    exp = (a * b + (n - a) * (n - b)) / (n * n),
    de = (2 * (a + b) * (2 * n - a - b)) / (2 * n * (2 * n - 1));
  return {
    n,
    pct: 100 * obs,
    kappa: exp === 1 ? null : (obs - exp) / (1 - exp),
    alpha: de === 0 ? null : 1 - (n - match) / n / de,
  };
}
export function matrix(p, docs, rows = "all", col = "doc") {
  const ds = idMap(docs),
    codes = idMap(p.codes),
    groups = new Map();
  const get = (d) =>
    col === "doc"
      ? d.id
      : (col.startsWith("attr:") ? d.attrs?.[col.slice(5)] : d[col]) || "";
  for (const d of docs) {
    const key = get(d);
    groups.set(key, col === "doc" ? d.title : key || "(Unspecified)");
  }
  const grid = p.codes
    .filter(
      (c) =>
        rows === "all" || (rows === "parents" ? !c.parentId : !!c.parentId),
    )
    .map((c) => ({ code: c, cells: new Map(), total: 0 }));
  const byId = new Map(grid.map((x) => [x.code.id, x]));
  for (const s of p.spans) {
    const d = ds.get(s.docId);
    if (!d) continue;
    let c = codes.get(s.codeId);
    if (rows === "parents") while (c?.parentId) c = codes.get(c.parentId);
    const row = byId.get(c?.id);
    if (!row) continue;
    const k = get(d);
    if (!row.cells.has(k)) row.cells.set(k, []);
    row.cells.get(k).push(s);
    row.total++;
  }
  return {
    groups,
    grid,
    table: [
      ["Code", ...groups.values(), "Total"],
      ...grid.map((r) => [
        pathOf(r.code, codes),
        ...[...groups.keys()].map((k) => r.cells.get(k)?.length || 0),
        r.total,
      ]),
    ],
  };
}
export function booleanQuery(p, docs, a, b, op, dist) {
  const A = descendants(p.codes, a),
    B = descendants(p.codes, b),
    out = [],
    seen = new Set();
  const groups = new Map();
  for (const s of p.spans) {
    if (!groups.has(s.docId)) groups.set(s.docId, []);
    groups.get(s.docId).push(s);
  }
  for (const d of docs) {
    const data = groups.get(d.id) || [],
      aa = data.filter((s) => A.has(s.codeId)),
      bb = data.filter((s) => B.has(s.codeId));
    if (["AND", "OR", "NOT"].includes(op)) {
      if (
        op === "AND"
          ? aa.length && bb.length
          : op === "OR"
            ? aa.length || bb.length
            : aa.length && !bb.length
      )
        out.push({ docId: d.id });
      continue;
    }
    for (const x of aa)
      for (const y of bb) {
        if (x.id === y.id) continue;
        const gap = Math.max(x.start - y.end, y.start - x.end);
        if (op === "OVERLAP" ? gap >= 0 : gap > dist) continue;
        const start = Math.min(x.start, y.start),
          end = Math.max(x.end, y.end),
          key = d.id + "|" + start + "|" + end;
        if (!seen.has(key)) {
          out.push({ docId: d.id, start, end });
          seen.add(key);
        }
      }
  }
  return out;
}
export function csv(rows) {
  return (
    "\uFEFF" +
    Papa.unparse(rows, { escapeFormulae: /^[\s]*[=+\-@\t\r]/, quotes: true })
  );
}
