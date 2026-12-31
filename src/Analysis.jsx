import Intersections from "./Intersections";
import { Grid2X2 } from "lucide-react";
import React, { useState, useMemo } from "react";
import {
  Save,
  Trash2,
  Download,
  Search,
  Table2,
  UsersRound,
  ListFilter,
  WholeWord,
  ArrowUpRight,
  NotebookPen,
  FileText,
  Check,
  Pencil,
  Tags,
  Plus,
} from "lucide-react";
import { Popup, Form, Actions, Dot, Options, Ico, Snippet } from "./ui";
import {
  addSpans,
  rangeKey,
  uid,
  idMap,
  descendants,
  searchText,
  booleanQuery,
  words,
  sentiment,
  matrix,
  pathOf,
  parseCSV,
  risDocs,
} from "./model";
import { exportCSV, download, quotes, codebook, qdc, backup } from "./io";
import Comparison from "./Comparison";
function Head({ title, note, children }) {
  return (
    <div className="line heading">
      <div>
        <h2>{title}</h2>
        <p className="muted">{note}</p>
      </div>
      <div className="row wrap">{children}</div>
    </div>
  );
}
function List({ data, render, size = 120 }) {
  const [n, set] = useState(size);
  return (
    <>
      {data.slice(0, n).map(render)}
      {!data.length && <p className="empty">No results in this selection.</p>}
      {n < data.length && (
        <button className="btn" onClick={() => set(n + size)}>
          Show more · {data.length - n} remaining
        </button>
      )}
    </>
  );
}
function Result({ s, d, jump }) {
  return (
    <button
      className="result"
      data-hit-doc={d.id}
      onClick={() => jump(d.id, s.start, s.end)}
    >
      <b>{d.title}</b>
      <span>
        {s.start == null ? (
          [d.role, d.mode, d.tenure].filter(Boolean).join(" · ")
        ) : (
          <Snippet d={d} s={s} />
        )}
      </span>
      <ArrowUpRight />
    </button>
  );
}
function Matrix({ p, docs, params, change, ds, jump }) {
  const { rows = "all", col = "doc" } = params;
  const { grid, groups, table } = useMemo(
    () => matrix(p, docs, rows, col),
    [p, docs, rows, col],
  );
  const [detail, set] = useState(null);
  const measure = params.measure || "count";
  const totals = [...groups.keys()].map((k) =>
    grid.reduce((n, r) => n + (r.cells.get(k)?.length || 0), 0),
  );
  const display = (n, row, j) =>
    measure === "count"
      ? n
      : (
          (100 * n) /
          Math.max(1, measure === "row" ? row.total : totals[j])
        ).toFixed(1) + "%";
  const output =
    measure === "count"
      ? table
      : [
          table[0],
          ...grid.map((r, i) => [
            table[i + 1][0],
            ...table[i + 1].slice(1, -1).map((n, j) => display(n, r, j)),
            r.total,
          ]),
        ];
  const columns = [...new Set(docs.flatMap((d) => Object.keys(d.attrs || {})))];
  const max = grid.reduce(
    (m, r) => [...r.cells.values()].reduce((n, c) => Math.max(n, c.length), m),
    1,
  );
  return (
    <div className="panel pad">
      <Head
        title="Coding matrix"
        note="Choose a cell to read the coded passages. Parent totals include all descendants."
      >
        <select
          id="matrix-row-mode"
          value={rows}
          onChange={(e) => {
            change({ rows: e.target.value });
            set(null);
          }}
        >
          <option value="all">All direct codes</option>
          <option value="parents">Parent themes</option>
          <option value="children">Child codes</option>
        </select>
        <select
          id="matrix-col-mode"
          value={col}
          onChange={(e) => {
            change({ col: e.target.value });
            set(null);
          }}
        >
          <option value="doc">Sources</option>
          <option value="role">Role</option>
          <option value="mode">Mode</option>
          <option value="tenure">Tenure</option>
          {columns.map((k) => (
            <option key={k} value={"attr:" + k}>
              {k}
            </option>
          ))}
        </select>
        <select
          id="measure"
          value={measure}
          onChange={(e) => change({ measure: e.target.value })}
        >
          <option value="count">References</option>
          <option value="row">Row %</option>
          <option value="column">Column %</option>
        </select>
        <button
          id="btn-export-csv"
          className="btn"
          onClick={() => exportCSV("coding_matrix_" + measure, output)}
        >
          <Download />
          CSV
        </button>
      </Head>
      <div className="gridscroll scroll">
        <table className="dtable heat" id="matrix-table">
          <thead>
            <tr>
              {table[0].map((t, i) => (
                <th key={i}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((r) => (
              <tr key={r.code.id}>
                <td>
                  <Dot c={r.code} /> {r.code.parentId ? "↳ " : ""}
                  {r.code.name}
                </td>
                {[...groups].map(([k, t], j) => {
                  const cells = r.cells.get(k) || [];
                  return (
                    <td key={k}>
                      <button
                        className="matrix-cell"
                        title={r.code.name + " · " + t}
                        onClick={() => set({ c: r.code.id, k })}
                        style={{
                          background: cells.length
                            ? "color-mix(in srgb," +
                              r.code.color +
                              " " +
                              (10 + Math.round((cells.length * 42) / max)) +
                              "%,white)"
                            : "#f4f7f7",
                        }}
                      >
                        {display(cells.length, r, j)}
                      </button>
                    </td>
                  );
                })}
                <td>{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!grid.length && (
        <p className="empty">Create a code or change the row filter.</p>
      )}
      {detail && grid.some((r) => r.code.id === detail.c) && (
        <div className="details" id="matrix-drilldown-list">
          <h3>
            {grid.find((r) => r.code.id === detail.c).code.name} ·{" "}
            {groups.get(detail.k)}
          </h3>
          <List
            data={
              grid.find((r) => r.code.id === detail.c).cells.get(detail.k) || []
            }
            render={(r) => (
              <Result key={r.id} s={r} d={ds.get(r.docId)} jump={jump} />
            )}
          />
        </div>
      )}
    </div>
  );
}
function BooleanSearch({ p, docs, ds, params, change, jump }) {
  const a = params.a || p.codes[0]?.id,
    b = params.b || p.codes[4]?.id || p.codes[1]?.id || a,
    op = params.op || "AND",
    dist = params.dist ?? 120;
  const out = useMemo(
    () => booleanQuery(p, docs, a, b, op, dist),
    [p, docs, a, b, op, dist],
  );
  return (
    <div className="panel pad">
      <Head
        title="Boolean and proximity search"
        note="AND, OR and NOT compare sources. Overlap and Near compare distinct passages, including child codes."
      />
      <div className="row wrap controls">
        <select
          id="bool-code-a"
          value={a}
          onChange={(e) => change({ a: e.target.value })}
        >
          <Options items={p.codes} />
        </select>
        <select
          id="bool-op"
          value={op}
          onChange={(e) => change({ op: e.target.value })}
        >
          {["AND", "OR", "NOT", "OVERLAP", "NEAR"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          id="bool-code-b"
          value={b}
          onChange={(e) => change({ b: e.target.value })}
        >
          <Options items={p.codes} />
        </select>
        {op === "NEAR" && (
          <label>
            Maximum gap{" "}
            <input
              type="number"
              value={dist}
              min="0"
              max="1000000"
              onChange={(e) => change({ dist: Math.max(0, +e.target.value) })}
            />{" "}
            characters
          </label>
        )}
      </div>
      <div className="details" id="boolean-results">
        <h3>{out.length} matches</h3>
        <List
          data={out}
          render={(r, i) => (
            <Result key={i} s={r} jump={jump} d={ds.get(r.docId)} />
          )}
        />
      </div>
    </div>
  );
}
function Review({ matches, ds, close, accept, title }) {
  const [check, set] = useState(new Set(matches.map((_, i) => i)));
  return (
    <Popup title={title} close={close} wide>
      <label>
        <input
          type="checkbox"
          id="check-all"
          checked={check.size === matches.length}
          onChange={(e) =>
            set(
              e.target.checked ? new Set(matches.map((_, i) => i)) : new Set(),
            )
          }
        />{" "}
        Select all · {matches.length} new matches
      </label>
      <div className="scroll preview">
        <List
          data={matches}
          render={(s, i) => {
            const d = ds.get(s.docId);
            return (
              <label className="pick" key={i}>
                <input
                  type="checkbox"
                  data-pending={i}
                  checked={check.has(i)}
                  onChange={() => {
                    const next = new Set(check);
                    if (!next.delete(i)) next.add(i);
                    set(next);
                  }}
                />{" "}
                <b>{d.title}</b>
                <p>
                  <Snippet d={d} s={s} />
                </p>
              </label>
            );
          }}
        />
      </div>
      <button
        className="btn primary"
        id="accept-matches"
        disabled={!check.size}
        onClick={() => {
          accept(matches.filter((_, i) => check.has(i)));
          close();
        }}
      >
        Code {check.size} matches
      </button>
    </Popup>
  );
}
function TextQuery({ p, docs, ds, jump, params, change, commit, toast }) {
  const { term = "", whole = false, sensitive = false } = params;
  const matches = useMemo(
    () => searchText(docs, term, whole, sensitive),
    [docs, term, whole, sensitive],
  );
  const [review, set] = useState(null);
  const id = params.target || p.codes[0]?.id,
    c = p.codes.find((x) => x.id === id);
  function prepare() {
    const seen = new Set(p.spans.map(rangeKey)),
      items = matches
        .map((x) => ({ ...x, codeId: id }))
        .filter((s) => !seen.has(rangeKey(s)));
    if (items.length) set(items);
    else toast("All matches already have this code.");
  }
  const top = matches.slice(0, 6);
  return (
    <div className="panel pad">
      <Head
        title="Text search"
        note="Inspect keywords in context. Open a passage to read the full source, or choose the matches to code."
      >
        <button
          className="btn"
          disabled={!matches.length}
          onClick={() =>
            exportCSV("text_search", [
              ["Source", "Text", "Start", "End"],
              ...matches.map((s) => [
                ds.get(s.docId).title,
                ds.get(s.docId).content.slice(s.start, s.end),
                s.start,
                s.end,
              ]),
            ])
          }
        >
          <Download />
          CSV
        </button>
      </Head>
      <div className="row wrap controls">
        <input
          id="kwic-input"
          className="grow"
          placeholder="Search for text"
          type="search"
          value={term}
          onChange={(e) => change({ term: e.target.value })}
        />
        <label>
          <input
            type="checkbox"
            checked={whole}
            onChange={(e) => change({ whole: e.target.checked })}
          />{" "}
          Whole words
        </label>
        <label>
          <input
            type="checkbox"
            checked={sensitive}
            onChange={(e) => change({ sensitive: e.target.checked })}
          />{" "}
          Match case
        </label>
      </div>
      <div className="two kwic">
        <div>
          <div className="row wrap">
            <h3>{matches.length} matches</h3>
            <select
              id="autocode-target-select"
              value={id || ""}
              onChange={(e) => change({ target: e.target.value })}
            >
              <Options items={p.codes} />
            </select>
            <button
              className="btn primary"
              id="btn-autocode-matches"
              onClick={prepare}
              disabled={!c || !matches.length}
            >
              Review matches
            </button>
          </div>
          <div id="kwic-results" className="details scroll">
            <List
              data={matches}
              render={(s, i) => (
                <Result key={i} s={s} d={ds.get(s.docId)} jump={jump} />
              )}
            />
          </div>
        </div>
        <div>
          <h3>Word tree · first six contexts</h3>
          <div className="wordtree">
            {top.length > 0 && (
              <>
                <b>{term}</b>
                <svg
                  id="word-tree-svg"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                >
                  {top.map((s, i) => {
                    const y = ((i + 0.5) * 100) / top.length;
                    return (
                      <path
                        key={i}
                        fill="none"
                        vectorEffect="non-scaling-stroke"
                        stroke="#86bcac"
                        strokeWidth="1.5"
                        d={`M 30 ${y} C 42 ${y}, 37 50, 50 50 S 58 ${y},70 ${y}`}
                      />
                    );
                  })}
                </svg>
              </>
            )}
            {top.map((s, i) => {
              const d = ds.get(s.docId);
              return (
                <button key={i} onClick={() => jump(d.id, s.start, s.end)}>
                  <span>
                    {d.content.slice(Math.max(0, s.start - 22), s.start)}
                  </span>
                  <span>{d.content.slice(s.end, s.end + 22)}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      {review && (
        <Review
          title={"Apply " + c.name}
          matches={review}
          ds={ds}
          close={() => set(null)}
          accept={(items) =>
            commit(
              (a) => addSpans(a, items),
              "Coded " + items.length + " matches",
            )
          }
        />
      )}
    </div>
  );
}
function Frequency({ docs, params, change, search }) {
  const { min = 3, stop = true } = params,
    rows = useMemo(() => words(docs, min, stop), [docs, min, stop]);
  return (
    <div className="panel pad">
      <Head
        title="Word frequency"
        note="Open a word to inspect its context. Tokenization uses the browser’s language support."
      >
        <label>
          Minimum length{" "}
          <input
            type="number"
            min="1"
            max="40"
            value={min}
            onChange={(e) => change({ min: Math.max(1, +e.target.value) })}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={stop}
            onChange={(e) => change({ stop: e.target.checked })}
          />{" "}
          Omit common English words
        </label>
        <button
          className="btn"
          onClick={() =>
            exportCSV("frequency", [
              ["Term", "Count", "Sources"],
              ...rows.map((r) => [r.word, r.count, r.n]),
            ])
          }
        >
          <Download />
          CSV
        </button>
      </Head>
      <div className="scroll gridscroll">
        <table className="dtable">
          <thead>
            <tr>
              <th>Term</th>
              <th>Frequency</th>
              <th>Sources</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 1000).map((r) => (
              <tr key={r.word}>
                <td>
                  <button className="link" onClick={() => search(r.word, true)}>
                    {r.word}
                  </button>
                </td>
                <td>
                  <div className="row">
                    {r.count}
                    <b
                      className="freq"
                      style={{
                        width:
                          Math.min(83, (r.count * 83) / rows[0].count) + "%",
                      }}
                    />
                  </div>
                </td>
                <td>{r.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">
        {rows.length} unique terms. The table shows up to 1,000 rows. CSV
        includes all terms.
      </p>
    </div>
  );
}
const tabs = [
  ["matrix", "Matrix", Table2, Matrix],
  ["intersections", "Intersections", Grid2X2, Intersections],
  ["boolean", "Boolean", ListFilter, BooleanSearch],
  ["kwic", "Text search", Search, TextQuery],
  ["frequency", "Frequency", WholeWord, Frequency],
  ["irr", "Agreement", UsersRound, Comparison],
];
export function Queries(v) {
  const { p, ui, setUI, commit } = v,
    params = ui.params,
    scope = params.scope || "all",
    change = (patch) => {
      set("");
      setUI({ params: { ...params, ...patch } });
    };
  const ds = useMemo(() => idMap(p.docs), [p]);
  const choice = useMemo(
    () => [
      ["all", "All sources", p.docs],
      ...p.sets.map((s) => [
        "set:" + s.id,
        "Set · " + s.name,
        s.docIds.map((id) => ds.get(id)),
      ]),
      ...p.cases.map((c) => [
        "case:" + c.id,
        "Case · " + c.name,
        c.docIds.map((id) => ds.get(id)),
      ]),
      ...p.docs.map((d) => ["doc:" + d.id, d.title, [d]]),
    ],
    [p],
  );
  const docs = choice.find((c) => c[0] === scope)?.[2] || [];
  const Panel = tabs.find((t) => t[0] === ui.query)[3];
  const [stored, set] = useState("");
  function save() {
    const name = prompt("Name these query settings")?.trim();
    if (!name) return;
    const id = uid("q"),
      args = { ...params };
    if (ui.query === "boolean") {
      args.a ??= p.codes[0]?.id || "";
      args.b ??= p.codes[4]?.id || p.codes[1]?.id || args.a;
    }
    commit(
      (a) => a.queries.push({ id, name, type: ui.query, params: args }),
      "Query saved",
    );
    set(id);
  }
  return (
    <section className="view" id="view-queries">
      <nav className="tabs">
        {tabs.map(([k, t, I]) => (
          <button
            key={k}
            className={ui.query === k ? "active" : ""}
            data-qtab={k}
            onClick={() => {
              set("");
              setUI({ query: k });
            }}
          >
            <I />
            {t}
          </button>
        ))}
      </nav>
      <div className="row wrap scope">
        <label>
          Scope{" "}
          <select
            id="scope"
            value={scope}
            onChange={(e) => change({ scope: e.target.value })}
          >
            {choice.map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <span className="muted">{docs.length} sources</span>
        <div className="grow" />
        {p.queries.length > 0 && (
          <>
            <select
              id="stored"
              value={stored}
              onChange={(e) => {
                set(e.target.value);
                const q = p.queries.find((x) => x.id === e.target.value);
                if (q) setUI({ params: q.params, query: q.type });
              }}
            >
              <option value="">Saved queries</option>
              <Options items={p.queries} />
            </select>
            <Ico
              Icon={Trash2}
              title="Delete saved query"
              disabled={!stored}
              onClick={() => {
                if (confirm("Remove saved query?")) {
                  commit(
                    (a) =>
                      (a.queries = a.queries.filter((x) => x.id !== stored)),
                    "Query deleted",
                  );
                  set("");
                }
              }}
            />
          </>
        )}
        <button id="save-query" className="btn" onClick={save}>
          <Save />
          Save query
        </button>
      </div>
      <div id={"qpanel-" + ui.query}>
        <Panel
          key={scope}
          {...v}
          docs={docs}
          ds={ds}
          params={params}
          change={change}
          search={(term, whole = true, sensitive = false) =>
            setUI({ query: "kwic", params: { term, whole, sensitive, scope } })
          }
        />
      </div>
    </section>
  );
}
function applyTerms(a, items) {
  const codes = new Map(a.codes.map((c) => [c.name, c]));
  const ready = items.map((s) => {
    if (!codes.has(s.name)) {
      const c = {
        id: uid("c"),
        name: s.name,
        color: s.color || "#177e79",
        desc: "Rule-based suggestion reviewed by the researcher.",
        parentId: null,
      };
      codes.set(c.name, c);
      a.codes.push(c);
    }
    return {
      codeId: codes.get(s.name).id,
      docId: s.docId,
      start: s.start,
      end: s.end,
    };
  });
  addSpans(a, ready);
}
export function AutoCode({ p, commit, jump, search, toast }) {
  const ds = useMemo(() => idMap(p.docs), [p]),
    items = useMemo(() => sentiment(p.docs), [p]);
  const [skip, set] = useState(new Set()),
    [review, modal] = useState(null);
  const themes = useMemo(
    () =>
      words(p.docs, 4)
        .sort((a, b) => b.score - a.score)
        .slice(0, 8),
    [p],
  );
  const entities = useMemo(
    () =>
      [
        "Slack",
        "Notion",
        "Zoom",
        "Figma",
        "Loom",
        "Huddles",
        "RFC",
        "Wednesdays",
        "Mondays",
        "Tuesdays",
        "Thursdays",
      ]
        .map((t) => [t, searchText(p.docs, t, true, true).length])
        .filter(([, n]) => n),
    [p],
  );
  const chosen = items.filter((s, i) => s.label !== "Neutral" && !skip.has(i));
  function add(rows) {
    commit((a) => applyTerms(a, rows), "Applied reviewed suggestions");
  }
  function batch(k) {
    const el = document.getElementById(k + "-batch-input");
    try {
      const docs = k === "csv" ? parseCSV(el.value) : risDocs(el.value);
      commit(
        (a) => a.docs.push(...docs),
        "Imported " + docs.length + " sources",
      );
      el.value = "";
      jump(docs[0].id);
    } catch (e) {
      toast(e.message);
    }
  }
  return (
    <section className="view" id="view-autocode">
      <Head
        title="Review auto-coding"
        note="Local English keyword rules suggest sentiment. Check each suggestion against the source before applying it."
      />
      <div className="two auto-layout">
        <div className="panel pad">
          <Head
            title="Sentence sentiment"
            note="Interviewer prompts are excluded."
          >
            <button
              id="btn-autocode-sentiment"
              className="btn primary"
              disabled={!chosen.length}
              onClick={() =>
                add(
                  chosen.map((s) => ({
                    ...s,
                    name: "Sentiment: " + s.label,
                    color: s.label === "Positive" ? "#168967" : "#d35269",
                  })),
                )
              }
            >
              <Check />
              Apply {chosen.length}
            </button>
          </Head>
          <div id="sentiment-summary-bars" className="row">
            {["Positive", "Neutral", "Negative"].map((t) => (
              <div key={t} className={"sent " + t}>
                {t}
                <b>{items.filter((s) => s.label === t).length}</b>
              </div>
            ))}
          </div>
          <div className="scroll suggestions" id="sentiment-sentences-list">
            {items.map((s, i) => {
              const d = ds.get(s.docId);
              return (
                <div className="row" key={i}>
                  {s.label !== "Neutral" ? (
                    <input
                      aria-label="Accept sentence"
                      type="checkbox"
                      checked={!skip.has(i)}
                      data-sent={i}
                      onChange={() => {
                        const next = new Set(skip);
                        if (!next.delete(i)) next.add(i);
                        set(next);
                      }}
                    />
                  ) : (
                    <div style={{ width: 13 }} />
                  )}
                  <small className={s.label}>{s.label}</small>
                  <button onClick={() => jump(d.id, s.start, s.end)}>
                    <b>{d.title}</b> · {d.content.slice(s.start, s.end)}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
        <div className="stack">
          <div className="panel pad">
            <Head
              title="Theme suggestions"
              note="Terms ranked by frequency and inverse document frequency. Choose a term to review matches."
            />
            {themes.map((t) => (
              <div className="line term" key={t.word}>
                <b>{t.word}</b>
                <span className="muted">
                  {t.count} mentions · {t.n} sources
                </span>
                <button
                  className="btn"
                  data-autotheme={t.word}
                  onClick={() => modal(t.word)}
                >
                  Review
                </button>
              </div>
            ))}
          </div>
          <div className="panel pad">
            <Head
              title="Known names and tools"
              note="Case-sensitive matches from the built-in vocabulary."
            />
            <div className="row wrap">
              {entities.map(([t, n]) => (
                <button
                  className="tag"
                  data-ner={t}
                  key={t}
                  onClick={() => search(t, true, true)}
                >
                  {t}
                  <small>{n}</small>
                </button>
              ))}
              {!entities.length && "No matches."}
            </div>
          </div>
        </div>
      </div>
      <div className="panel pad">
        <Head
          title="Batch import"
          note="Paste CSV with title and content headers, or records from a reference manager."
        />
        <div className="two">
          {["csv", "ris"].map((k) => (
            <div key={k}>
              <textarea
                className="field"
                rows="3"
                id={k + "-batch-input"}
                placeholder={
                  k === "csv" ? "title,role,mode,tenure,content" : "TY  - JOUR"
                }
              />
              <button
                className="btn"
                id={"btn-import-" + k + "-batch"}
                onClick={() => batch(k)}
              >
                Import {k.toUpperCase()}
              </button>
            </div>
          ))}
        </div>
      </div>
      {review && (
        <Review
          title={"Theme · " + review}
          matches={searchText(p.docs, review, true)}
          ds={ds}
          close={() => modal(null)}
          accept={(items) =>
            add(items.map((s) => ({ ...s, name: "Theme: " + review })))
          }
        />
      )}
    </section>
  );
}
export function Reports({ p, open, commit, jump }) {
  const [mode, set] = useState("parents"),
    [by, group] = useState("docs"),
    [edit, show] = useState(null);
  const docs = idMap(p.docs),
    cs = idMap(p.codes),
    cols = p.codes.filter((c) => !c.parentId || mode === "all");
  const byDoc = new Map(p.docs.map((d) => [d.id, new Map()]));
  for (const s of p.spans) {
    let c = cs.get(s.codeId);
    if (mode === "parents") while (c.parentId) c = cs.get(c.parentId);
    const list = byDoc.get(s.docId);
    if (!list.has(c.id)) list.set(c.id, []);
    list.get(c.id).push(s);
  }
  const grid = p[by].map((x) => [
    x,
    cols.map((c) => {
      const key = x.id + "|" + c.id,
        refs = (by === "cases" ? x.docIds : [x.id]).flatMap(
          (id) => byDoc.get(id)?.get(c.id) || [],
        );
      return {
        key,
        c,
        refs,
        title: x.name || x.title,
        body: p.summaries[key] || "",
      };
    }),
  ]);
  function output() {
    exportCSV("framework", [
      ["Unit", "Code", "Summary", "References", "Evidence"],
      ...grid.flatMap(([x, row]) =>
        row.map((a) => [
          a.title,
          pathOf(a.c, cs),
          a.body,
          a.refs.length,
          a.refs
            .map(
              (r) =>
                docs.get(r.docId).title +
                " · " +
                docs.get(r.docId).content.slice(r.start, r.end),
            )
            .join("\n"),
        ]),
      ),
    ]);
  }
  return (
    <section className="view" id="view-framework">
      <Head
        title="Framework matrix"
        note="Write a summary for each intersection. Select an excerpt to verify it in context."
      >
        <button className="btn" onClick={() => open({ kind: "import" })}>
          Import backup
        </button>
        <button
          className="btn primary"
          onClick={() => open({ kind: "exports" })}
        >
          <Download />
          Export project
        </button>
      </Head>
      <div className="panel pad">
        <div className="row wrap controls">
          <select value={by} onChange={(e) => group(e.target.value)}>
            <option value="docs">Sources</option>
            <option value="cases">Cases</option>
          </select>
          <select
            id="framework-theme-filter"
            value={mode}
            onChange={(e) => set(e.target.value)}
          >
            <option value="parents">Parent themes with descendants</option>
            <option value="all">All direct codes</option>
          </select>
          <div className="grow" />
          <button className="btn" onClick={output} id="framework-export">
            <Download />
            Framework CSV
          </button>
        </div>
        <div className="gridscroll scroll">
          <table id="framework-table" className="dtable">
            <thead>
              <tr>
                <th>{by === "cases" ? "Case" : "Source"}</th>
                {cols.map((c) => (
                  <th key={c.id}>
                    <Dot c={c} /> {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.map(([x, row]) => (
                <tr key={x.id}>
                  <td>
                    {x.title || x.name}
                    <p className="muted">{x.role}</p>
                  </td>
                  {row.map((a) => (
                    <td key={a.key}>
                      <button className="edit-summary" onClick={() => show(a)}>
                        <Pencil />
                        {a.body || "Add summary"}
                      </button>
                      {a.refs.map((s) => (
                        <button
                          className="evidence"
                          data-go-ref={s.id}
                          key={s.id}
                          onClick={() => jump(s.docId, s.start, s.end)}
                        >
                          {docs.get(s.docId).content.slice(s.start, s.end)}
                        </button>
                      ))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {!grid.length && (
            <p className="empty">Add sources or create cases to begin.</p>
          )}
        </div>
      </div>
      {edit && (
        <Popup
          title={edit.title + " · " + edit.c.name}
          close={() => show(null)}
        >
          <Form
            submit={({ summary }) => {
              commit((a) => {
                a.summaries[edit.key] = summary;
              }, "Saved summary");
              show(null);
            }}
          >
            <textarea
              className="field"
              id="summary-text"
              name="summary"
              defaultValue={edit.body}
              rows="5"
            />
            <Actions label="Save summary" />
          </Form>
          <div className="preview scroll">
            {edit.refs.map((r) => (
              <p key={r.id}>
                {docs.get(r.docId).content.slice(r.start, r.end)}
              </p>
            ))}
          </div>
        </Popup>
      )}
    </section>
  );
}
