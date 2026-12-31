import { idMap, pathOf, uid } from "./model.js";
export const stances = {
  support: "Supports",
  challenge: "Challenges",
  context: "Context",
};
export const makeFinding = (title, body = "") => ({
  id: uid("finding"),
  title,
  body,
  state: "draft",
  evidence: [],
});
export function indexEvidence(p) {
  const docs = idMap(p.docs),
    codes = idMap(p.codes),
    spans = idMap(p.spans);
  const names = new Map(p.codes.map((c) => [c.id, pathOf(c, codes)]));
  function cite(spanId, stance = "support", note = "") {
    const s = spans.get(spanId);
    if (!s) return null;
    const d = docs.get(s.docId);
    return {
      spanId,
      stance,
      note,
      docId: d.id,
      source: d.title,
      codeId: s.codeId,
      path: names.get(s.codeId),
      start: s.start,
      end: s.end,
      quote: d.content.slice(s.start, s.end),
    };
  }
  return { docs, codes, spans, names, cite };
}
export const sameQuote = (a, b) =>
  a.docId === b.docId && a.start === b.start && a.end === b.end;
export function issue(e, index) {
  const s = index.spans.get(e.spanId);
  if (!s || s.docId !== e.docId) return "Reference removed";
  const d = index.docs.get(e.docId);
  if (
    s.start !== e.start ||
    s.end !== e.end ||
    d.content.slice(s.start, s.end) !== e.quote
  )
    return "Passage changed";
  if (e.codeId !== s.codeId || index.names.get(s.codeId) !== e.path)
    return "Code changed";
  if (d.title !== e.source) return "Source renamed";
  return "";
}
export function inspect(f, idx) {
  const all = f.evidence.map((e) => ({ ...e, warning: issue(e, idx) }));
  const valid = all.filter((x) => !x.warning);
  const flagged = all.length - valid.length;
  const groups = new Map();
  for (const e of valid) {
    if (!groups.has(e.docId))
      groups.set(e.docId, {
        id: e.docId,
        name: e.source,
        support: 0,
        challenge: 0,
        context: 0,
      });
    groups.get(e.docId)[e.stance]++;
  }
  const sources = [...groups.values()];
  const count = (rows, s) => rows.filter((x) => x[s] > 0).length;
  const supports = count(sources, "support"),
    challenges = count(sources, "challenge");
  for (const x of sources) {
    x.withoutSupport = supports - Number(x.support > 0);
    x.withoutChallenge = challenges - Number(x.challenge > 0);
  }
  const notes = [];
  if (flagged)
    notes.push(
      `${flagged} saved ${flagged === 1 ? "quotation needs" : "quotations need"} review. Counts exclude flagged material.`,
    );
  if (supports === 0)
    notes.push(
      "No current supporting passage. Add evidence or narrow the claim.",
    );
  if (supports === 1)
    notes.push(
      "Support comes from a single source. Removing it leaves no supporting source.",
    );
  if (!challenges)
    notes.push(
      "No challenge has been recorded. Look for passages that could qualify the claim.",
    );
  const blankNotes = valid.filter((x) => !x.note.trim()).length;
  if (blankNotes)
    notes.push(
      `Explain how ${blankNotes} ${blankNotes === 1 ? "quotation relates" : "quotations relate"} to the finding.`,
    );
  return { all, valid, flagged, sources, supports, challenges, notes };
}
export function candidateSpans(
  p,
  idx,
  f,
  {
    code = "",
    doc = "",
    q = "",
    unseen = false,
    unheard = false,
    group = "",
  } = {},
) {
  const ids = new Set(f.evidence.map((e) => e.spanId));
  const ranges = new Set(
    f.evidence.map((e) => [e.docId, e.start, e.end].join("|")),
  );
  const linked = new Set(
    f.evidence.filter((e) => !issue(e, idx)).map((e) => e.docId),
  );
  const codeIds = new Set([code]);
  if (code) {
    let old = 0;
    while (codeIds.size > old) {
      old = codeIds.size;
      for (const c of p.codes) if (codeIds.has(c.parentId)) codeIds.add(c.id);
    }
  }
  const subset = group
    ? new Set([...p.sets, ...p.cases].find((i) => i.id === group)?.docIds || [])
    : null;
  const term = q.toLocaleLowerCase().trim();
  return p.spans.filter((s) => {
    if (
      (doc && doc !== s.docId) ||
      (subset && !subset.has(s.docId)) ||
      (code && !codeIds.has(s.codeId)) ||
      (unheard && linked.has(s.docId))
    )
      return false;
    if (
      unseen &&
      (ids.has(s.id) || ranges.has([s.docId, s.start, s.end].join("|")))
    )
      return false;
    if (!term) return true;
    const d = idx.docs.get(s.docId);
    return [
      d.title,
      idx.names.get(s.codeId),
      d.content.slice(s.start, s.end),
    ].some((t) => t.toLocaleLowerCase().includes(term));
  });
}
export function demoFinding(p, idx) {
  if (
    !["s1", "s7", "s19", "s20"].every((id) => idx.spans.has(id)) ||
    p.docs[0]?.id !== "doc_1" ||
    idx.cite("s1").quote !== "my uninterrupted deep work blocks have doubled" ||
    !idx.cite("s19").quote.startsWith("Waiting hours for async answers")
  )
    return null;
  const f = makeFinding(
    "Working from home protects time for focused work",
    "Maya and David describe longer blocks of uninterrupted work. Samira’s experience suggests that access to help matters when someone is just starting out.",
  );
  f.id = "remote_example";
  f.evidence = [
    idx.cite(
      "s1",
      "support",
      "Maya compares uninterrupted time before and after moving home.",
    ),
    idx.cite(
      "s7",
      "support",
      "David describes the same benefit on the days he works at home.",
    ),
    idx.cite(
      "s19",
      "challenge",
      "Samira’s work stalled when she needed help. Protected time alone did not resolve the blocker.",
    ),
    idx.cite(
      "s20",
      "context",
      "Pairing changed her experience. The difference may depend on how a team organizes access to colleagues.",
    ),
  ];
  return f;
}
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function packetData(p, f, idx, aliases = false) {
  const report = inspect(f, idx);
  const names = new Map();
  for (const e of report.all)
    if (!names.has(e.docId))
      names.set(e.docId, aliases ? "Source " + (names.size + 1) : e.source);
  const sources = report.sources.map((s) => ({ ...s, name: names.get(s.id) }));
  const rows = report.all.map((e) => ({ ...e, source: names.get(e.docId) }));
  const state = report.flagged
    ? "Needs review"
    : f.state === "reviewed"
      ? "Reviewed"
      : "Draft";
  const csv = [
    [
      "Finding",
      "Interpretation",
      "Status",
      "Relation",
      "Source",
      "Code path",
      "Quotation",
      "Rationale",
      "Start (UTF-16)",
      "End (exclusive)",
      "Verification",
    ],
    ...rows.map((e) => [
      f.title,
      f.body,
      state,
      stances[e.stance],
      e.source,
      e.path,
      e.quote,
      e.note,
      e.start,
      e.end,
      e.warning || "Current",
    ]),
  ];
  const body = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(f.title)} · Evidence review</title><style>
 *{box-sizing:border-box}body{margin:0 auto;padding:38px 6%;max-width:1020px;font:16px/1.52 system-ui;color:#21373b;overflow-wrap:anywhere}header{color:#176553;font-size:13px;font-weight:650;display:flex;justify-content:space-between;border-bottom:2px solid #358975;padding-bottom:12px}h1{font-size:clamp(26px,4vw,40px);line-height:1.15;letter-spacing:-1px}p,blockquote{white-space:pre-wrap}h2{margin:30px 0 9px;font-size:20px}small{display:block;color:#486269}strong{color:#0c6858}.challenge,.alert{color:#973a26}.context{color:#475693}.tray{padding:18px;border-radius:10px;background:#edf5f2}button,select{max-width:100%;font:inherit;padding:6px 10px;border-radius:6px;background:white;border:1px solid #afc3bc;color:#164d41}article{padding:18px 0;border-bottom:1px solid #cee0dd;break-inside:avoid}blockquote{font:19px/1.45 Georgia,serif;margin:13px 0}article p{font-size:14px;margin:8px 0}li{margin:6px 0}footer{padding:20px 0;font-size:12px;color:#54706c}button{cursor:pointer}#simulation{font-weight:650;margin:8px 0}details{margin-top:9px}summary{cursor:pointer;color:#096d5a}.pair{display:flex;gap:12px;flex-wrap:wrap;align-items:center}hr{height:1px;background:#cbded8;border:0}
 @media print{.pair,button,details,#simulation{display:none}body{padding:0}article[hidden]{display:block}h2{break-after:avoid}}@media(max-width:500px){body{font-size:14px;padding:20px 5%}header{display:block}}</style>
 <header>QualiLab Pro &nbsp; / &nbsp; Evidence review <span>${state} · ${new Date().toISOString().slice(0, 10)} UTC</span></header><h1>${esc(f.title)}</h1><p>${esc(f.body)}</p>
 <section class="tray"><b>${report.valid.length} current quotations from ${sources.length} sources</b><p>${report.supports} supporting sources · ${report.challenges} challenging sources · ${report.flagged} flagged quotations</p><div class="pair"><label for="omit">Exclude one source</label><select id="omit"><option value="">None</option>${sources.map((s, i) => `<option value="${i}" data-s="${s.withoutSupport}" data-c="${s.withoutChallenge}">${esc(s.name)}</option>`).join("")}</select></div><div id="simulation" role="status"></div>
 <small>Each source counts once per position. The same source can support and challenge a claim. Excluding a source changes the counts and hides its current quotations. These counts do not measure certainty or the number of people interviewed.</small></section>
 ${report.notes.length ? `<h2>Review notes</h2><ul>${report.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
 <h2>Evidence</h2><div class="pair"><select id="stance" aria-label="Evidence type"><option value="">All positions</option><option value="support">Supports</option><option value="challenge">Challenges</option><option value="context">Context</option></select><button id="print">Print all</button></div>
 ${rows.map((e, i) => `<article data-src="${e.warning ? -1 : sources.findIndex((x) => x.id === e.docId)}" data-kind="${e.stance}"><strong class="${e.stance}">${i + 1} · ${stances[e.stance]}</strong> &nbsp; ${esc(e.source)}<small>${esc(e.path)} · ${e.start} to ${e.end}</small>${e.warning ? `<b class="alert">${esc(e.warning)} · Saved quotation excluded from counts</b>` : ""}<blockquote>${esc(e.quote)}</blockquote><p>${esc(e.note)}</p></article>`).join("")}<p id="empty" hidden>No quotations match these filters.</p>
 <footer>Offsets are measured in UTF-16 code units from zero, excluding the end. This file contains the selected quotations and notes as saved at export. Verify them against the project before publication.${aliases ? " Source titles were replaced with local labels. Quotation text and notes are unchanged." : ""}</footer>
 <script>const o=document.getElementById("omit"),s=document.getElementById("stance");function update(){const opt=o.selectedOptions[0];document.getElementById("simulation").textContent=o.value===""?"":"Remaining sources · "+opt.dataset.s+" supporting · "+opt.dataset.c+" challenging";let n=0;for(const el of document.querySelectorAll("article")){el.hidden=(s.value!==""&&el.dataset.kind!==s.value)||(o.value!==""&&el.dataset.src===o.value);if(!el.hidden)n++}document.getElementById("empty").hidden=n>0}o.onchange=s.onchange=update;document.getElementById("print").onclick=()=>{o.value=s.value="";update();window.print()};</script></html>`;
  return { html: body, csv };
}
