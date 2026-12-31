import React, {
  useEffect,
  useState,
  useRef,
  useLayoutEffect,
  useMemo,
} from "react";
import {
  ArrowDownWideNarrow,
  ChevronLeft,
  BookmarkPlus,
  Download,
  RotateCcw,
  CircleMinus,
  Plus,
  Files,
  FileText,
  AudioLines,
  Image,
  Tags,
  NotebookPen,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  PanelLeft,
  PanelRight,
  Search,
  Quote,
  Maximize,
  Minimize,
  Ellipsis,
  Pencil,
  Pointer,
  MousePointer2,
  X,
} from "lucide-react";
import {
  label,
  idMap,
  descendants,
  addSpans,
  sentences,
  searchText,
  pathOf,
} from "./model";
import { Ico, Filter, Dot, Options, textLabel, Popup } from "./ui";
import Media from "./Media";
import { exportCSV } from "./io";
import "./studio.css";

function confirmRemoval(project, span) {
  return (
    !project.findings?.some((f) =>
      f.evidence.some((t) => t.spanId === span.id),
    ) ||
    confirm(
      "Remove this code? The saved quotation will stay in Findings until you remove it there.",
    )
  );
}
function coverageOf(p, codes = null) {
  const map = new Map(
    p.docs.map((d) => [
      d.id,
      { d, length: d.content.length, refs: [], runs: [] },
    ]),
  );
  for (const span of p.spans) {
    if (!codes || codes.has(span.codeId)) map.get(span.docId).refs.push(span);
  }
  for (const row of map.values()) {
    const { refs, runs, length } = row;
    for (const { start, end } of refs.sort((a, b) => a.start - b.start)) {
      const tail = runs.at(-1);
      if (tail && tail.end >= start) tail.end = Math.max(tail.end, end);
      else runs.push({ start, end });
    }
    row.covered = runs.reduce((n, r) => n + r.end - r.start, 0);
    row.ratio = length ? row.covered / length : 0;
  }
  return map;
}
function gapsOf(row) {
  const { d, runs, length } = row;
  let i = 0;
  const gaps = [];
  for (const { start, end } of [...runs, { start: length, end: length }]) {
    if (i < start) {
      const raw = d.content.slice(i, start);
      if (raw.trim())
        gaps.push({
          start: i + raw.length - raw.trimStart().length,
          end: i + raw.trimEnd().length,
        });
    }
    i = end;
  }
  return gaps;
}
function rate(v) {
  if (v === 1 || v === 0) return v === 1 ? "100%" : "0%";
  if (v > 0.999) return ">99.9%";
  if (v < 0.001) return "<0.1%";
  return (100 * v).toFixed(1).replace(/\.0$/, "") + "%";
}
function Coverage({ p, d, all, cs, close, jump }) {
  const [filter, setFilter] = useState("");
  const [branch, setBranch] = useState(true);
  const [pick, setPick] = useState(d.id);
  const [order, setOrder] = useState("project");
  const [page, paginate] = useState(1);
  const map = useMemo(
    () =>
      filter
        ? coverageOf(
            p,
            branch ? descendants(p.codes, filter) : new Set([filter]),
          )
        : all,
    [p, filter, branch, all],
  );
  const current = map.get(pick);
  const rows = Array.from(map.values());
  if (order === "least") rows.sort((a, b) => a.ratio - b.ratio);
  if (order === "most") rows.sort((a, b) => b.ratio - a.ratio);
  if (order === "name") rows.sort((a, b) => a.d.title.localeCompare(b.d.title));
  const totalLength = rows.reduce((n, r) => n + r.length, 0),
    totalCovered = rows.reduce((n, r) => n + r.covered, 0);
  const gaps = useMemo(() => gapsOf(current), [current]);
  const childCodes = filter && p.codes.some((c) => c.parentId === filter);
  const title = filter ? pathOf(cs.get(filter), cs) : "All codes";
  function download() {
    const head = [
      "Source",
      "Code",
      "Include descendants",
      "References",
      "Covered UTF-16 units",
      "Total UTF-16 units",
      "Coverage (%)",
      "Source ID",
      "Code ID",
    ];
    const items = rows.map((r) => [
      r.d.title,
      title,
      filter ? (branch ? "Yes" : "No") : "All",
      r.refs.length,
      r.covered,
      r.length,
      r.length ? +(r.ratio * 100).toFixed(4) : "",
      r.d.id,
      filter,
    ]);
    exportCSV("text_coverage", [head, ...items]);
  }
  function go(g) {
    close();
    jump(current.d.id, g?.start, g?.end);
  }
  return (
    <Popup id="coverage-view" title="Text coverage" wide close={close}>
      <div className="cov-filter">
        <select
          className="field"
          id="coverage-filter"
          aria-label="Filter by code"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            paginate(1);
          }}
        >
          <option value="">All codes</option>
          {p.codes.map((c) => (
            <option value={c.id} key={c.id}>
              {pathOf(c, cs)}
            </option>
          ))}
        </select>
        <select
          id="coverage-sort"
          className="field"
          aria-label="Sort sources"
          value={order}
          onChange={(e) => setOrder(e.target.value)}
        >
          <option value="project">Project order</option>
          <option value="least">Least coded first</option>
          <option value="most">Most coded first</option>
          <option value="name">Source name</option>
        </select>
      </div>
      {childCodes && (
        <label>
          <input
            id="coverage-descendants"
            type="checkbox"
            checked={branch}
            onChange={(e) => {
              setBranch(e.target.checked);
              paginate(1);
            }}
          />{" "}
          Include child codes
        </label>
      )}
      <div className="cov-head">
        <div>
          <b id="coverage-total">
            {totalLength ? rate(totalCovered / totalLength) : "N/A"}
          </b>
          <div>
            {totalCovered.toLocaleString()} of {totalLength.toLocaleString()}{" "}
            text units coded
          </div>
        </div>
        <button id="coverage-export" className="btn" onClick={download}>
          <Download />
          CSV
        </button>
      </div>
      <p>
        Overlapping passages count once. The total includes spaces, speaker
        names and line breaks, measured in UTF-16 code units.
      </p>
      <div
        className="cov-list scroll"
        key={order}
        role="group"
        aria-label="Sources"
      >
        {rows.map((r) => (
          <button
            key={r.d.id}
            data-coverage={r.d.id}
            aria-pressed={r === current}
            onClick={() => {
              setPick(r.d.id);
              paginate(1);
            }}
          >
            <span>{r.d.title}</span>
            <div className="cov-bar">
              <i style={{ width: r.ratio * 100 + "%" }} />
            </div>
            <b>{r.length ? rate(r.ratio) : "N/A"}</b>
          </button>
        ))}
      </div>
      <div className="cov-sub">
        <strong>{current.d.title}</strong>
        <button className="btn" id="coverage-open" onClick={() => go()}>
          Open source
          <ArrowUpRight />
        </button>
      </div>
      <div className="cov-count" aria-live="polite">
        {current.refs.length.toLocaleString()}{" "}
        {current.refs.length === 1 ? "reference" : "references"} ·{" "}
        {current.covered.toLocaleString()} of {current.length.toLocaleString()}{" "}
        units coded
      </div>
      <h3 className="cov-gaps-title">
        {filter ? "Passages outside this code" : "Uncoded passages"}{" "}
        <small>{gaps.length}</small>
      </h3>
      <div className="cov-gaps scroll" key={[pick, filter, branch].join(":")}>
        {gaps.slice(0, 12 * page).map((g) => (
          <button key={g.start} data-gap={g.start} onClick={() => go(g)}>
            <span>
              {current.d.content.slice(g.start, Math.min(g.end, g.start + 300))}
            </span>
            <ArrowUpRight />
          </button>
        ))}
        {gaps.length > 12 * page && (
          <button onClick={() => paginate(page + 1)}>Show more</button>
        )}
        {!gaps.length && (
          <p>No passages left apart from possible whitespace.</p>
        )}
      </div>
    </Popup>
  );
}

// Match the storage format while keeping every edit on a grapheme boundary.
function boundaries(text) {
  const seg =
    typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)
      : null;
  function left(i) {
    if (i <= 0) return 0;
    if (i >= text.length) return text.length;
    if (seg) return seg.containing(i).index;
    if (text[i] === "\n" && text[i - 1] === "\r") return i - 1;
    if (/[\uDC00-\uDFFF]/.test(text[i])) i--;
    while (i > 0) {
      const cp = String.fromCodePoint(text.codePointAt(i));
      if (
        !/[\p{M}\p{Emoji_Modifier}\u200d]/u.test(cp) &&
        text[i - 1] !== "\u200d"
      )
        break;
      i--;
      if (i > 0 && /[\uDC00-\uDFFF]/.test(text[i])) i--;
    }
    return i;
  }
  function next(i) {
    if (i >= text.length) return text.length;
    if (seg) {
      const item = seg.containing(i);
      return item.index + item.segment.length;
    }
    let e = left(i);
    do {
      e += text.codePointAt(e) > 65535 ? 2 : 1;
    } while (e < text.length && left(e) < e);
    return e;
  }
  return { left, next, right: (i) => (left(i) === i ? i : next(i)) };
}
function Adjust({ s, cs, d, refs, close, commit, setUI }) {
  const c = cs.get(s.codeId);
  const text = d.content;
  const { left, next, right } = useMemo(() => boundaries(text), [text]);
  const [a, setA] = useState(String(s.start)),
    [b, setB] = useState(String(s.end));
  const start = Number(a),
    end = Number(b);
  const inBounds =
    a !== "" &&
    b !== "" &&
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    start >= 0 &&
    end <= text.length &&
    end > start;
  const valid = inBounds && left(start) === start && left(end) === end;
  const changed = start !== s.start || end !== s.end;
  const duplicate =
    valid &&
    changed &&
    refs.some(
      (t) =>
        t.codeId === s.codeId &&
        t.id !== s.id &&
        t.start === start &&
        t.end === end,
    );
  const snippet = valid ? text.slice(start, end) : "";
  const error = !inBounds
    ? "Choose a start before the end, within this source."
    : !valid
      ? "This position splits a character. Use the arrows to move to its edge."
      : !snippet.trim()
        ? "Include some text in the passage."
        : duplicate
          ? "This code is already applied to the same range."
          : "";
  function move(pos, dir) {
    const n = pos === "start" ? start : end,
      write = pos === "start" ? setA : setB;
    const i = Math.max(0, Math.min(text.length, Math.trunc(n) || 0));
    const to = dir === 1 ? next(i) : left(i - 1);
    write(String(to));
  }
  function change(lo, hi) {
    const raw = text.slice(lo, hi);
    setA(String(left(lo + raw.length - raw.trimStart().length)));
    setB(String(right(lo + raw.trimEnd().length)));
  }
  function expand(type) {
    if (!valid) return;
    if (type === "sentence") {
      if (Intl.Segmenter) {
        const lines = new Intl.Segmenter(undefined, {
          granularity: "sentence",
        }).segment(text);
        const first = lines.containing(start),
          last = lines.containing(end - 1);
        return change(first.index, last.index + last.segment.length);
      }
      const seq = sentences(text);
      return change(
        seq.findLast((r) => r.start <= start)?.start || 0,
        seq.find((r) => r.end >= end)?.end || text.length,
      );
    }
    const from =
      Math.max(
        text.lastIndexOf("\n", start - 1),
        text.lastIndexOf("\r", start - 1),
      ) + 1;
    const after = text.slice(end).search(/[\r\n]/);
    change(start ? from : 0, after < 0 ? text.length : end + after);
  }
  function save() {
    if (!changed || error) return;
    commit((p) => {
      const target = p.spans.find((t) => t.id === s.id);
      target.start = start;
      target.end = end;
    }, "Adjusted passage · " + c.name);
    close();
    setUI({
      selection: null,
      inspect: null,
      clip: false,
      focusRange: { start, end },
      go: Date.now(),
      marks: true,
      finding: false,
      docTerm: "",
    });
  }
  function endpoint(pos, title, value, write) {
    return (
      <div className="ref-end">
        <label htmlFor={"ref-" + pos}>{title}</label>
        <div>
          <Ico
            id={pos + "-left"}
            title={"Move " + pos + " one character left"}
            Icon={ChevronLeft}
            onClick={() => move(pos, -1)}
          />
          <input
            type="number"
            id={"ref-" + pos}
            value={value}
            inputMode="numeric"
            min={0}
            max={text.length}
            onChange={(e) => write(e.target.value)}
          />
          <Ico
            id={pos + "-right"}
            title={"Move " + pos + " one character right"}
            Icon={ChevronRight}
            onClick={() => move(pos, 1)}
          />
        </div>
      </div>
    );
  }
  const before = valid ? left(Math.max(0, start - 85)) : 0,
    after = valid ? right(Math.min(text.length, end + 85)) : 0;
  return (
    <Popup id="adjust-view" title="Adjust coded passage" wide close={close}>
      <div className="ref-path">
        <Dot c={c} />
        {pathOf(c, cs)}
      </div>
      <div
        className="ref-preview"
        id="ref-preview"
        style={{ "--glow": c.color }}
      >
        {valid ? (
          <>
            {before > 0 ? "…" : ""}
            {text.slice(before, start)}
            <mark>
              {snippet.length > 760
                ? snippet.slice(0, left(start + 360) - start) +
                  " … " +
                  text.slice(right(end - 360), end)
                : snippet}
            </mark>
            {text.slice(end, after)}
            {after < text.length ? "…" : ""}
          </>
        ) : (
          "Choose valid endpoints to preview the passage."
        )}
      </div>
      <div className="ref-edges">
        {endpoint("start", "Start", a, setA)}
        {endpoint("end", "End (exclusive)", b, setB)}
      </div>
      <p id="ref-info" aria-live="polite" className={error ? "danger" : ""}>
        {error ||
          `${end - start} of ${text.length} UTF-16 units. Positions start at 0.`}
      </p>
      <div className="ref-actions">
        <span>Expand to</span>
        <button
          className="btn"
          id="ref-sentence"
          disabled={!valid}
          onClick={() => expand("sentence")}
        >
          Sentence
        </button>
        <button
          className="btn"
          id="ref-paragraph"
          disabled={!valid}
          onClick={() => expand("paragraph")}
        >
          Paragraph
        </button>
      </div>
      <div className="ref-foot">
        <button
          id="ref-reset"
          className="ico"
          title="Reset endpoints"
          aria-label="Reset endpoints"
          disabled={!changed}
          onClick={() => {
            setA(String(s.start));
            setB(String(s.end));
          }}
        >
          <RotateCcw />
        </button>
        <div className="grow" />
        <button className="btn" onClick={close}>
          Cancel
        </button>
        <button
          id="ref-save"
          className="btn primary"
          disabled={!changed || !!error}
          onClick={save}
        >
          Save changes
        </button>
      </div>
    </Popup>
  );
}

function Sources({ p, d, ui, setUI, open, jump, mode, navigate, counts, all }) {
  const [order, setOrder] = useState("default");

  const [fold, toggle] = useState(false),
    q = ui.sourceFilter || "";
  const [mediaFold, setMF] = useState(false);
  let ds = q
    ? p.docs.filter((a) =>
        [
          a.title,
          a.role,
          a.mode,
          a.tenure,
          ...Object.values(a.attrs || {}),
          a.content,
        ].some((t) => t?.toLowerCase().includes(q.toLowerCase())),
      )
    : p.docs;
  if (order === "name")
    ds = [...ds].sort((a, b) => a.title.localeCompare(b.title));
  if (order === "least")
    ds = [...ds].sort((a, b) => all.get(a.id).ratio - all.get(b.id).ratio);
  if (order === "most")
    ds = [...ds].sort((a, b) => all.get(b.id).ratio - all.get(a.id).ratio);
  if (order === "uncoded") ds = ds.filter((x) => !all.get(x.id).covered);
  let percent = 0;
  const bands = p.codes
    .filter((c) => !c.parentId && counts[c.id])
    .map((c) => {
      const start = percent;
      percent += (counts[c.id] * 100) / p.spans.length;
      return (
        c.color +
        " " +
        start +
        "% " +
        (percent - Math.min(0.8, (percent - start) * 0.08)) +
        "%,transparent " +
        (percent - Math.min(0.8, (percent - start) * 0.08)) +
        "% " +
        percent +
        "%"
      );
    });

  return (
    <aside className="side" id="pane-sources">
      <div className="panelhead">
        <h2>
          Sources <small>{p.docs.length}</small>
        </h2>
        <Ico
          id="btn-add-source-inline"
          title="Import"
          Icon={Plus}
          onClick={() => open({ kind: "import" })}
        />
      </div>
      <Filter
        id="source-search"
        label="Search sources"
        value={q}
        change={(v) => setUI({ sourceFilter: v })}
      />
      <div className="scroll grow" id="source-list">
        <div className="source-cap">
          <button
            className="cap"
            aria-expanded={!!q || !fold}
            onClick={() => toggle(!fold)}
          >
            {fold && !q ? <ChevronRight /> : <ChevronDown />}Documents
          </button>
          <label
            className={"doc-sort " + (order !== "default" ? "ordered" : "")}
            title="Sort and filter sources"
          >
            <ArrowDownWideNarrow />
            <select
              id="source-order"
              value={order}
              aria-label="Sort and filter sources"
              onChange={(e) => {
                setOrder(e.target.value);
                toggle(false);
              }}
            >
              <option value="default">Project order</option>
              <option value="name">Source name</option>
              <option value="least">Least coded first</option>
              <option value="most">Most coded first</option>
              <option value="uncoded">Uncoded only</option>
            </select>
          </label>
        </div>
        {order !== "default" && (
          <button
            className="source-filter-pill"
            title="Reset source order"
            onClick={() => setOrder("default")}
          >
            {
              {
                name: "By name",
                least: "Least coded first",
                most: "Most coded first",
                uncoded: "Uncoded only",
              }[order]
            }
            <X />
          </button>
        )}
        {(!fold || q) &&
          (ds.length ? (
            ds.map((x) => {
              const [num, name] = label(x);
              const row = all.get(x.id);
              const selected = x === d && mode === "text";
              return (
                <button
                  key={x.id}
                  data-source={x.id}
                  title={x.title + " · " + rate(row.ratio) + " coded"}
                  aria-current={selected ? "true" : undefined}
                  className={"source " + (selected ? "on" : "")}
                  onClick={() => jump(x.id)}
                >
                  <FileText />
                  <div>
                    <strong>{name}</strong>
                    <span>
                      {[num, x.role].filter(Boolean).join(" · ") || "Text"}
                    </span>
                  </div>
                  <div className="source-numbers">
                    <small>{row.refs.length}</small>
                    <i
                      className="source-progress"
                      aria-label={rate(row.ratio) + " coded"}
                    >
                      <i style={{ width: row.ratio * 100 + "%" }} />
                    </i>
                  </div>
                </button>
              );
            })
          ) : (
            <p className="empty">
              {q
                ? "No matching sources."
                : order === "uncoded" && p.docs.length
                  ? "Every source has been coded."
                  : "Import your first source."}
            </p>
          ))}
        <button
          className="cap"
          aria-expanded={!mediaFold}
          onClick={() => setMF(!mediaFold)}
        >
          {mediaFold ? <ChevronRight /> : <ChevronDown />}Multimedia
        </button>
        {!mediaFold &&
          [
            ["media", AudioLines, "Audio & video", p.mediaRegions],
            ["image", Image, "Image", p.imageRegions],
          ].map(([m, I, title, items]) => (
            <button
              className={"source " + (mode === m ? "on" : "")}
              key={m}
              data-mode={m}
              aria-current={mode === m ? "true" : undefined}
              onClick={() =>
                setUI({
                  mode: m,
                  pane: "editor",
                  selection: null,
                  inspect: null,
                  tap: false,
                })
              }
            >
              <I />
              <strong>{title}</strong>
              <small>{items.length}</small>
            </button>
          ))}
      </div>
      <div id="overview">
        <button
          id="analytics"
          onClick={() => navigate("visuals", { visual: "cloud" })}
        >
          <span className="cap">Project overview</span>
          <ArrowUpRight />
        </button>
        <div className="summary">
          <div
            className="ring"
            style={{
              background: bands.length
                ? "conic-gradient(" + bands.join(",") + ")"
                : "#dfeae7",
            }}
          >
            <div>
              <strong
                style={{
                  fontSize:
                    p.spans.length > 99999
                      ? "12px"
                      : p.spans.length > 999
                        ? "15px"
                        : undefined,
                }}
              >
                {p.spans.length.toLocaleString()}
              </strong>
              Refs
            </div>
          </div>
          <div className="totals">
            <div>
              <Files />
              Sources<b>{p.docs.length}</b>
            </div>
            <div>
              <Tags />
              Codes<b>{p.codes.length}</b>
            </div>
            <div>
              <NotebookPen />
              Memos<b>{p.memos.length}</b>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
function Codebook({
  p,
  d,
  ui,
  setUI,
  code,
  open,
  jump,
  apply,
  counts,
  ds,
  cs,
}) {
  const q = ui.codeFilter || "",
    fold = ui.fold || {};
  const group = code ? descendants(p.codes, code.id) : new Set(),
    refs = p.spans.filter((s) => group.has(s.codeId));
  const [limit, more] = useState(40);
  function node(c, level = 0) {
    const kids = p.codes.filter((x) => x.parentId === c.id);
    const closed = fold[c.id] && !q;
    const sub = closed
      ? []
      : kids.map((k) => node(k, level + 1)).filter(Boolean);
    if (
      q &&
      !sub.length &&
      !(c.name + " " + c.desc).toLowerCase().includes(q.toLowerCase())
    )
      return null;
    return (
      <div key={c.id} className={"branch " + (level ? "child" : "")}>
        <div
          className={"node " + (c === code ? "selected" : "")}
          style={{ "--selected-bg": c.color + "20" }}
        >
          {kids.length ? (
            <button
              title="Toggle children"
              aria-label={"Toggle child codes of " + c.name}
              aria-expanded={!closed}
              data-fold={c.id}
              onClick={() => setUI({ fold: { ...fold, [c.id]: !fold[c.id] } })}
            >
              {closed ? <ChevronRight /> : <ChevronDown />}
            </button>
          ) : level ? null : (
            <i className="gap" />
          )}
          <button
            title={c.name + " · " + c.desc}
            data-code={c.id}
            aria-pressed={c === code}
            aria-label={
              (ui.selection ? "Apply " : "") +
              c.name +
              ", " +
              (counts[c.id] || 0) +
              " references"
            }
            onClick={() =>
              ui.selection ? apply(c.id, ui.selection) : setUI({ codeId: c.id })
            }
          >
            <Dot c={c} />
            <span>{c.name}</span>
            <small>{counts[c.id] || 0}</small>
          </button>
        </div>
        {!!sub.length && <div className="children">{sub}</div>}
      </div>
    );
  }
  const roots = p.codes
    .filter((c) => !c.parentId)
    .map((c) => node(c))
    .filter(Boolean);
  return (
    <aside id="pane-codebook" className="side">
      <div className="panelhead">
        <button
          aria-pressed={!ui.memo}
          className={"sub " + (!ui.memo ? "active" : "")}
          id="right-tab-codebook"
          onClick={() => setUI({ memo: false })}
        >
          <Tags />
          Codebook
        </button>
        <button
          aria-pressed={!!ui.memo}
          className={"sub " + (ui.memo ? "active" : "")}
          id="right-tab-memos"
          onClick={() => setUI({ memo: true })}
        >
          <NotebookPen />
          Memos <small>{p.memos.length}</small>
        </button>
      </div>
      {ui.memo ? (
        <div id="panel-memos" className="scroll">
          <button
            id="new-memo"
            className="btn primary"
            onClick={() => open({ kind: "memo", range: ui.selection })}
          >
            <Plus />
            New memo
          </button>
          {p.memos.map((m) => (
            <article key={m.id}>
              <button
                data-edit-memo={m.id}
                onClick={() => open({ kind: "memo", m })}
              >
                {m.title}
                <Pencil />
              </button>
              <p>{m.body}</p>
              <button
                className="memolink"
                disabled={!m.docId && !m.codeId}
                onClick={() =>
                  m.docId
                    ? jump(m.docId, m.start, m.end)
                    : setUI({
                        memo: false,
                        codeId: m.codeId,
                        codeFilter: "",
                        fold: {},
                      })
                }
              >
                {textLabel(m, p)}
              </button>
            </article>
          ))}
        </div>
      ) : (
        <div id="panel-codebook">
          <div className="tools">
            <Filter
              id="codebook-search"
              label="Search codes"
              value={q}
              change={(v) => setUI({ codeFilter: v })}
            />
            <Ico
              id="btn-new-code"
              title="Create a code (N)"
              className="ico add"
              Icon={Plus}
              onClick={() => open({ kind: "code", range: ui.selection })}
            />
          </div>
          <div id="codebook-tree" className="scroll">
            {roots.length ? (
              roots
            ) : (
              <p className="empty">
                {q ? "No matches." : "Use + to create your first code."}
              </p>
            )}
          </div>
          {code && (
            <div id="code-refs-drawer">
              <div className="line">
                <b>
                  <Dot c={code} />
                  {code.name}
                </b>
                <Ico
                  id="edit-code"
                  title="Edit or merge code"
                  Icon={Pencil}
                  onClick={() => open({ kind: "code", c: code })}
                />
              </div>
              <p>{code.desc || "No definition yet."}</p>
              <div className="cap">
                References <small>{refs.length}</small>
              </div>
              <div key={code.id} className="scroll refs">
                {refs.slice(0, limit).map((s) => (
                  <button
                    key={s.id}
                    data-link={s.id}
                    onClick={() => jump(s.docId, s.start, s.end)}
                    style={{ "--color": cs.get(s.codeId).color }}
                  >
                    <b>
                      {label(ds.get(s.docId))[1]}
                      <ArrowUpRight />
                    </b>
                    <span>
                      “{ds.get(s.docId).content.slice(s.start, s.end)}”
                    </span>
                  </button>
                ))}
                {limit < refs.length && (
                  <button onClick={() => more(limit + 60)}>Show more</button>
                )}
                {!refs.length && <p>No text references yet.</p>}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
function Transcript({
  d,
  p,
  ui,
  setUI,
  apply,
  cs,
  refs,
  hits,
  active,
  inspected,
}) {
  const box = useRef(),
    stripe = useRef();
  const [bars, setBars] = useState([]);
  const ranges = useMemo(
    () => (ui.tap ? sentences(d.content) : []),
    [ui.tap, d.content],
  );
  const terms = useMemo(() => {
    const spans = ui.marks ? refs : [];
    const records = [
      ...spans,
      ...ranges,
      ...hits,
      ...[ui.focusRange].filter(Boolean),
    ];
    const cuts = [
      ...new Set([
        0,
        d.content.length,
        ...records.flatMap((r) => [r.start, r.end]),
      ]),
    ].sort((a, b) => a - b);
    const content = d.content,
      parts = [];
    let i = 0,
      si = 0,
      opened = [],
      hi = 0,
      ti = 0,
      offset = 0;
    function section(end) {
      const items = [];
      while (offset < end) {
        const k = offset;
        while (cuts[i] <= k) i++;
        offset = Math.min(end, cuts[i]);
        while (spans[si]?.start <= k) opened.push(spans[si++]);
        opened = opened.filter((r) => r.end > k);
        while (hits[hi]?.end <= k) hi++;
        while (ranges[ti]?.end <= k) ti++;
        const found = hits[hi]?.start <= k,
          selectable = ranges[ti]?.start <= k;
        const codes = opened.map((r) => cs.get(r.codeId)),
          n = codes.length;
        const bg = codes
          .map(
            (c, j) =>
              c.color +
              "38 " +
              (j * 100) / n +
              "% " +
              ((j + 1) * 100) / n +
              "%",
          )
          .join(",");
        const focused =
          ui.focusRange && ui.focusRange.start <= k && ui.focusRange.end > k;
        items.push(
          <span
            key={k}
            data-start={k}
            data-sentence={selectable ? ti : undefined}
            data-hit={found ? (hi === active ? "current" : "other") : undefined}
            data-focus={focused || undefined}
            data-inspected={
              (inspected && opened.some((r) => r.id === inspected)) || undefined
            }
            data-refs={n ? opened.map((r) => r.id).join(" ") : undefined}
            className={n ? "coded" : ""}
            title={n ? codes.map((c) => c.name).join(" · ") : undefined}
            style={
              n
                ? {
                    "--color": codes[0].color,
                    background: "linear-gradient(to bottom," + bg + ")",
                  }
                : undefined
            }
          >
            {content.slice(k, offset)}
          </span>,
        );
      }
      return items;
    }
    for (const m of content.matchAll(/[^\r\n]+|[\r\n]+/g)) {
      const raw = m[0],
        end = m.index + raw.length;
      if (/^[\r\n]/.test(raw)) {
        parts.push(
          <span className="break" key={m.index}>
            {section(end)}
          </span>,
        );
        continue;
      }
      const speaker = raw.match(/^([\p{L}\d][\p{L}\p{M} ._'’-]{0,34}):[ \t]+/u);
      let head;
      if (speaker) {
        const who = speaker[1],
          ask = /^(interviewer|researcher|moderator|i|q)$/i.test(who),
          name = label(d)[1],
          display = who === name.split(" ")[0] ? name : who;
        head = (
          <div
            className={"speaker " + (ask ? "ask" : "")}
            data-initials={
              ask
                ? "IN"
                : display
                    .split(/\s+/)
                    .map((t) => t[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()
            }
          >
            {section(m.index + who.length)}
            <span className="punct">
              {section(m.index + speaker[0].length)}
            </span>
          </div>
        );
      }
      parts.push(
        <div className={"turn " + (speaker ? "spoken" : "")} key={m.index}>
          {head}
          <div className="talk">{section(end)}</div>
        </div>,
      );
    }
    return parts;
  }, [d, refs, hits, active, ranges, ui.focusRange, ui.marks, inspected]);
  useLayoutEffect(() => {
    const root = box.current;
    function draw() {
      if (!ui.stripes || !root.clientWidth) return setBars([]);
      const top = stripe.current.getBoundingClientRect().top,
        groups = new Map();
      for (const el of root.querySelectorAll("[data-refs]")) {
        const r = el.getBoundingClientRect();
        for (const id of el.dataset.refs.split(" ")) {
          const g = groups.get(id) || { id, top: r.top, bottom: r.bottom };
          g.bottom = Math.max(g.bottom, r.bottom);
          groups.set(id, g);
        }
      }
      const lanes = [],
        byRef = idMap(refs);
      setBars(
        [...groups.values()].map((g) => {
          let lane = 0;
          while (lanes[lane] > g.top - 3) lane++;
          lanes[lane] = g.bottom;
          return {
            ...g,
            offset: g.top - top,
            lane,
            c: cs.get(byRef.get(g.id).codeId),
          };
        }),
      );
    }
    const ob = new ResizeObserver(draw);
    ob.observe(root);
    draw();
    return () => ob.disconnect();
  }, [terms, ui.stripes, ui.font]);
  useLayoutEffect(() => {
    const root = box.current;
    const target =
      root.querySelector("[data-hit=current]") ||
      root.querySelector("[data-focus]");
    if (target) target.scrollIntoView({ block: "center" });
    else if (!ui.finding) document.getElementById("reader").scrollTop = 0;
  }, [ui.go, ui.docTerm, active]);
  function capture() {
    const sel = window.getSelection();
    if (
      !sel.rangeCount ||
      sel.isCollapsed ||
      ui.tap ||
      !d ||
      document.querySelector("dialog[open]")
    )
      return;
    const r = sel.getRangeAt(0);
    if (!box.current?.contains(r.commonAncestorContainer)) return;
    function pos(el, n) {
      if (el.nodeType === 3 && el.parentElement.hasAttribute("data-start"))
        return Number(el.parentElement.dataset.start) + n;
      const before = document.createRange();
      before.selectNodeContents(box.current);
      before.setEnd(el, n);
      return before.cloneContents().textContent.length;
    }
    let start = pos(r.startContainer, r.startOffset),
      end = pos(r.endContainer, r.endOffset);
    const raw = d.content.slice(start, end);
    if (!raw.trim()) return;
    start += raw.length - raw.trimStart().length;
    end -= raw.length - raw.trimEnd().length;
    if (ui.selection?.start !== start || ui.selection?.end !== end)
      setUI({ selection: { start, end, docId: d.id }, inspect: null });
  }
  useEffect(() => {
    let id;
    function check() {
      clearTimeout(id);
      id = setTimeout(capture, 60);
    }
    document.addEventListener("selectionchange", check);
    return () => {
      document.removeEventListener("selectionchange", check);
      clearTimeout(id);
    };
  });
  function tap(e) {
    if (!window.getSelection().isCollapsed) return;
    const t = e.target.closest("[data-start]");
    if (ui.tap && t?.dataset.sentence !== undefined)
      return apply(
        ui.codeId,
        { ...ranges[+t.dataset.sentence], docId: d.id },
        true,
      );
    setUI({
      selection: null,
      inspect: t?.dataset.refs?.split(" "),
      tap: false,
      focusRange: null,
    });
  }
  return (
    <>
      <div
        id="transcript-container"
        style={{ fontSize: ui.font }}
        ref={box}
        onMouseUp={capture}
        onClick={tap}
      >
        {terms}
      </div>
      <div id="stripes" ref={stripe}>
        {bars.map((b) => (
          <button
            key={b.id}
            title={b.c.name}
            aria-label={"Inspect " + b.c.name + " reference"}
            onClick={() =>
              setUI({ inspect: [b.id], selection: null, tap: false })
            }
            style={{
              background: b.c.color,
              top: b.offset,
              right: b.lane * 6,
              height: b.bottom - b.top,
            }}
          />
        ))}
      </div>
    </>
  );
}
function QuickCodes({ p, cs, selection, apply }) {
  const options = useMemo(() => {
    const seen = new Set();
    for (let k = p.spans.length - 1; k >= 0 && seen.size < 4; k--)
      seen.add(p.spans[k].codeId);
    return [...seen].map((id) => cs.get(id)).filter(Boolean);
  }, [p, cs]);
  useEffect(() => {
    function shortcut(e) {
      if (
        e.repeat ||
        e.defaultPrevented ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.isComposing ||
        e.target.isContentEditable ||
        /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
        document.querySelector("dialog[open]")
      )
        return;
      const code = /^[1-4]$/.test(e.key) && options[Number(e.key) - 1];
      if (code) {
        e.preventDefault();
        apply(code.id, selection);
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, [options, selection, apply]);
  if (!options.length) return null;
  return (
    <div
      role="group"
      aria-label="Recently applied codes"
      className="studio-quick"
    >
      <span>Recent</span>
      {options.map((code, j) => (
        <button
          key={code.id}
          data-quick={code.id}
          aria-keyshortcuts={String(j + 1)}
          title={"Apply " + pathOf(code, cs) + " (" + (j + 1) + ")"}
          onClick={() => apply(code.id, selection)}
        >
          <kbd>{j + 1}</kbd>
          <Dot c={code} />
          <span>{code.name}</span>
        </button>
      ))}
    </div>
  );
}
function Reader(v) {
  const { ui, setUI, d, p, code, open, apply, cs, commit, all, refs } = v;
  const [adjusting, adjust] = useState(null);
  const editing = refs.find((t) => t.id === adjusting);
  const coverage = all.get(d?.id);
  const origin =
    ui.fromFinding && p.findings?.find((f) => f.id === ui.fromFinding);
  const [activeRef, setRef] = useState(null);
  const cite = (s) => open({ kind: "cite", spanId: s.id });
  function remove(s) {
    if (!confirmRemoval(p, s)) return;
    commit((a) => {
      a.spans = a.spans.filter((t) => t.id !== s.id);
    }, "Code removed");
    clear();
  }
  function launchAdjust(s) {
    window.getSelection()?.removeAllRanges();
    adjust(s.id);
  }

  const hits = useMemo(
    () => searchText(d ? [d] : [], ui.docTerm),
    [d, ui.docTerm],
  );
  const active = (ui.hit || 0) % Math.max(hits.length, 1);
  const filtered = useMemo(() => {
    if (!ui.filter || !cs.has(ui.filter)) return refs;
    const ids = descendants(p.codes, ui.filter);
    return refs.filter((s) => ids.has(s.codeId));
  }, [refs, ui.filter, cs]);
  const selection = ui.selection,
    inspect = refs.filter((s) => ui.inspect?.includes(s.id));
  const chosen = inspect.find((t) => t.id === activeRef) || inspect[0];
  function clear() {
    window.getSelection()?.removeAllRanges();
    setUI({ selection: null, inspect: null, focusRange: null });
  }
  const next = (k) =>
    setUI({ hit: (active + k + hits.length) % Math.max(hits.length, 1) });
  return (
    <div id="studio-mode-text">
      {editing && (
        <Adjust
          s={editing}
          key={editing.id}
          d={d}
          cs={cs}
          refs={refs}
          close={() => adjust(null)}
          commit={commit}
          setUI={setUI}
        />
      )}
      <div className="toolbar">
        <Ico
          className="ico collapse-left"
          title="Toggle sources"
          id="hide-left"
          Icon={PanelLeft}
          onClick={() => setUI({ left: !ui.left, focus: false })}
        />
        <button
          className={"sub " + (!ui.clip ? "active" : "")}
          id="read"
          aria-pressed={!ui.clip}
          onClick={() => setUI({ clip: false })}
        >
          <FileText />
          Transcript
        </button>
        <button
          className={"sub " + (ui.clip ? "active" : "")}
          id="clips"
          aria-pressed={!!ui.clip}
          onClick={() =>
            setUI({
              clip: true,
              selection: null,
              inspect: null,
              tap: false,
              finding: false,
              docTerm: "",
            })
          }
        >
          <Quote />
          Excerpts <small>{refs.length}</small>
        </button>
        <div className="grow" />
        <Ico
          id="show-find"
          Icon={Search}
          title="Find in document"
          onClick={() => setUI({ finding: true, clip: false })}
        />
        <button
          className="ico"
          id="settings"
          title="Reading settings"
          onClick={() => open({ kind: "settings" })}
        >
          Aa
        </button>
        <Ico
          id="focus"
          Icon={ui.focus ? Minimize : Maximize}
          title="Focus mode (F)"
          onClick={() => setUI({ focus: !ui.focus })}
        />
        <Ico
          id="hide-right"
          className="ico collapse-right"
          Icon={PanelRight}
          title="Toggle codebook"
          onClick={() => setUI({ right: !ui.right, focus: false })}
        />
      </div>
      {origin && (
        <div className="ref-origin">
          <button
            id="back-to-finding"
            onClick={() =>
              v.navigate("findings", {
                findingId: origin.id,
                fromFinding: null,
              })
            }
          >
            <ChevronLeft />
            Back to finding
          </button>
          <span title={origin.title}>{origin.title}</span>
          <Ico
            Icon={X}
            title="Dismiss return link"
            onClick={() => setUI({ fromFinding: null })}
          />
        </div>
      )}
      {ui.finding && (
        <div className="toolrow">
          <input
            type="search"
            id="search-doc"
            autoFocus
            value={ui.docTerm || ""}
            onKeyDown={(e) => {
              if (e.key === "Enter") next(e.shiftKey ? -1 : 1);
              if (e.key === "Escape") setUI({ finding: false, docTerm: "" });
            }}
            placeholder="Find in transcript"
            onChange={(e) => setUI({ docTerm: e.target.value, hit: 0 })}
          />
          <span>
            {hits.length ? active + 1 : 0} / {hits.length}
          </span>
          <Ico
            id="prev-hit"
            Icon={ChevronUp}
            title="Previous"
            onClick={() => next(-1)}
          />
          <Ico
            id="next-hit"
            Icon={ChevronDown}
            title="Next"
            onClick={() => next(1)}
          />
          <Ico
            Icon={X}
            title="Close search"
            id="close-find"
            onClick={() => setUI({ finding: false, docTerm: "" })}
          />
        </div>
      )}
      {!d ? (
        <div className="blank pad">
          <Files />
          <h2>Add your first source</h2>
          <p>Import interviews, field notes or survey responses.</p>
          <button
            className="btn primary"
            id="first"
            onClick={() => open({ kind: "import" })}
          >
            Import sources
          </button>
          <button
            className="btn"
            onClick={() => {
              v.setUI({ guideTopic: "practice" });
              open({ kind: "help" });
            }}
          >
            Try practice data
          </button>
        </div>
      ) : (
        <>
          <div id="reader" className="scroll">
            <div className="page">
              <div id="doc-info">
                <div className="line">
                  <h1>{label(d)[1]}</h1>
                  <button
                    id="coverage"
                    title="Review text coverage and uncoded passages"
                    onClick={v.showCoverage}
                  >
                    <i style={{ "--coded": coverage.ratio * 100 + "%" }} />
                    {rate(coverage.ratio)} coded
                  </button>
                  <Ico
                    id="edit-doc"
                    title="Source details and whole-file coding"
                    Icon={Ellipsis}
                    onClick={() => open({ kind: "doc" })}
                  />
                </div>
                <div className="meta">
                  {[label(d)[0], d.role, d.tenure, d.mode]
                    .filter(Boolean)
                    .map((m, i) => (
                      <span key={i}>{m}</span>
                    ))}
                </div>
              </div>
              {ui.clip ? (
                <div id="excerpts">
                  {filtered.map((s) => (
                    <div key={s.id} className="studio-excerpt">
                      <button
                        data-link={s.id}
                        className="excerpt"
                        onClick={() => v.jump(d.id, s.start, s.end)}
                      >
                        <b>
                          <Dot c={cs.get(s.codeId)} />
                          {cs.get(s.codeId).name}
                          <ArrowUpRight />
                        </b>
                        {d.content.slice(s.start, s.end)}
                      </button>
                      <div>
                        <Ico
                          Icon={Pencil}
                          title="Adjust coded passage"
                          data-excerpt-adjust={s.id}
                          onClick={() => launchAdjust(s)}
                        />
                        <Ico
                          Icon={BookmarkPlus}
                          title="Add to finding"
                          data-excerpt-cite={s.id}
                          onClick={() => cite(s)}
                        />
                      </div>
                    </div>
                  ))}
                  {!filtered.length && (
                    <p className="empty">No excerpts in this view.</p>
                  )}
                </div>
              ) : (
                <Transcript
                  {...v}
                  hits={hits}
                  active={active}
                  inspected={chosen?.id}
                  refs={filtered}
                />
              )}
            </div>
          </div>
          <div id="dock">
            {selection && (
              <QuickCodes p={p} cs={cs} selection={selection} apply={apply} />
            )}
            <div className={"dockline " + (chosen ? "inspecting" : "")}>
              {selection ? (
                <>
                  <button
                    className="btn primary"
                    id="choose"
                    onClick={() => open({ kind: "choose", range: selection })}
                  >
                    <Tags />
                    Apply code
                  </button>
                  <button
                    className="btn"
                    id="in-vivo"
                    title="Use selected words as a code"
                    onClick={() =>
                      open({
                        kind: "code",
                        range: selection,
                        name: d.content.slice(selection.start, selection.end),
                      })
                    }
                  >
                    In vivo
                  </button>
                  <button
                    className="btn"
                    id="memo-pick"
                    onClick={() => open({ kind: "memo", range: selection })}
                  >
                    Memo
                  </button>
                  <div className="grow" />
                  <Ico
                    id="clear"
                    Icon={X}
                    title="Clear selection"
                    onClick={clear}
                  />
                </>
              ) : inspect.length ? (
                <>
                  <div className="inspect-item">
                    <Dot c={cs.get(chosen.codeId)} />
                    {inspect.length > 1 ? (
                      <select
                        id="inspect-code"
                        value={chosen.id}
                        aria-label="Select overlapping reference"
                        onChange={(e) => setRef(e.target.value)}
                      >
                        {inspect.map((x) => (
                          <option value={x.id} key={x.id}>
                            {pathOf(cs.get(x.codeId), cs)} · {x.start}–{x.end}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <b title={pathOf(cs.get(chosen.codeId), cs)}>
                        {cs.get(chosen.codeId).name}
                      </b>
                    )}
                    <Ico
                      Icon={CircleMinus}
                      data-remove={chosen.id}
                      title="Remove code from this passage"
                      onClick={() => remove(chosen)}
                    />
                  </div>
                  <div className="ref-controls">
                    <button
                      className="btn"
                      id="adjust-ref"
                      title="Adjust coded passage"
                      onClick={() => launchAdjust(chosen)}
                    >
                      <Pencil />
                      Adjust
                    </button>
                    <button
                      className="btn"
                      id="note-ref"
                      onClick={() => open({ kind: "memo", range: chosen })}
                    >
                      Memo
                    </button>
                    <button
                      className="btn primary cite-ref"
                      data-cite={chosen.id}
                      title="Add to finding"
                      aria-label="Add to finding"
                      onClick={() => cite(chosen)}
                    >
                      <BookmarkPlus />
                      <span>Add to finding</span>
                    </button>
                  </div>
                  <Ico id="close-ref" title="Close" Icon={X} onClick={clear} />
                </>
              ) : ui.tap && code ? (
                <>
                  <span className="hint">Tap a sentence</span>
                  <select
                    id="brush"
                    aria-label="Active code"
                    value={code.id}
                    onChange={(e) => setUI({ codeId: e.target.value })}
                  >
                    <Options items={p.codes} />
                  </select>
                  <div className="grow" />
                  <button
                    className="btn primary"
                    id="done"
                    onClick={() => setUI({ tap: false })}
                  >
                    Done
                  </button>
                </>
              ) : (
                <>
                  <span className="hint">
                    <MousePointer2 />
                    {ui.clip
                      ? "Open an excerpt in context"
                      : "Select text to apply a code"}
                  </span>
                  <div className="grow" />
                  {(!ui.marks || ui.filter) && (
                    <button
                      className="tag"
                      onClick={() => setUI({ filter: null, marks: true })}
                    >
                      Show all
                    </button>
                  )}
                  {!ui.clip && (
                    <button
                      id="tap"
                      onClick={() =>
                        code
                          ? setUI({
                              tap: true,
                              codeId: code.id,
                              marks: true,
                              filter: null,
                            })
                          : open({ kind: "code" })
                      }
                    >
                      <Pointer />
                      Tap to code <b />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
export default function Studio(v) {
  const { ui, p, d, setUI, mode, commit, toast } = v;
  const ds = useMemo(() => idMap(p.docs), [p]),
    cs = useMemo(() => idMap(p.codes), [p]);
  const counts = useMemo(() => {
    const out = {};
    for (const s of p.spans) {
      let c = cs.get(s.codeId);
      while (c) {
        out[c.id] = (out[c.id] || 0) + 1;
        c = cs.get(c.parentId);
      }
    }
    return out;
  }, [p]);
  const refs = useMemo(
    () =>
      p.spans
        .filter((s) => s.docId === d?.id)
        .sort((a, b) => a.start - b.start),
    [p, d],
  );
  function apply(id, r, toggle = false) {
    if (r.docId !== d?.id || !cs.has(id)) return;
    const dup = refs.find(
      (x) => x.codeId === id && x.start === r.start && x.end === r.end,
    );
    if (dup && !toggle) return toast("Already coded here");
    if (dup && !confirmRemoval(p, dup)) return;
    commit(
      (a) => {
        if (dup) a.spans = a.spans.filter((x) => x.id !== dup.id);
        else addSpans(a, [{ ...r, codeId: id }]);
      },
      (dup ? "Removed " : "Applied ") + cs.get(id).name,
    );
    window.getSelection()?.removeAllRanges();
    setUI({
      selection: null,
      inspect: null,
      codeId: id,
      filter: null,
      marks: true,
      pane: "editor",
    });
  }
  const all = useMemo(() => coverageOf(p), [p]);
  const [coverage, review] = useState(false);
  const props = {
    ...v,
    cs,
    ds,
    refs,
    counts,
    apply,
    all,
    showCoverage: () => review(true),
  };
  return (
    <section id="view-coding" data-pane={ui.pane}>
      {coverage && d && (
        <Coverage
          p={p}
          cs={cs}
          d={d}
          all={all}
          close={() => review(false)}
          jump={v.jump}
        />
      )}
      <div id="panes">
        {[
          ["sources", "Sources"],
          ["editor", "Workspace"],
          ["codebook", "Codebook"],
        ].map(([k, t]) => (
          <button
            data-mobile-pane={k}
            aria-pressed={ui.pane === k}
            key={k}
            className={ui.pane === k ? "active" : ""}
            onClick={() => setUI({ pane: k })}
          >
            {t}
          </button>
        ))}
      </div>
      <Sources {...props} />
      <div id="pane-editor">
        {mode === "text" ? <Reader {...props} /> : <Media {...v} />}
      </div>
      <Codebook {...props} />
    </section>
  );
}
