import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ChartNoAxesColumn,
  ChevronRight,
  Download,
  GitFork,
  Link2,
  Network,
  PanelsLeftBottom,
  RotateCcw,
  Split,
  X,
} from "lucide-react";
import { words } from "./model.js";
import { exportCSV as csv, download as saveFile } from "./io.js";
import "./visuals.css";

const TABS = [
  ["map", "Map", Network],
  ["treemap", "Hierarchy", PanelsLeftBottom],
  ["cluster", "Clusters", GitFork],
  ["compare", "Compare", Split],
  ["cloud", "Frequency", ChartNoAxesColumn],
];
const limit = (v, min, max) => Math.max(min, Math.min(v, max));
const short = (s, n = 22) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const number = (n) => n.toLocaleString("en-US");
const plural = (n, label) => number(n) + " " + label + (n === 1 ? "" : "s");
const PALETTE = [
  "#087864",
  "#4465bd",
  "#8660b0",
  "#b45a36",
  "#227e97",
  "#a23462",
];

function exportGraphic(id, name) {
  const svg = document.getElementById(id).cloneNode(true);
  svg.removeAttribute("class");
  svg.setAttribute("width", svg.viewBox.baseVal.width);
  svg.setAttribute("height", svg.viewBox.baseVal.height);
  svg.setAttribute("font-family", "Inter, Arial, sans-serif");
  saveFile(
    name + ".svg",
    new XMLSerializer().serializeToString(svg),
    "image/svg+xml",
  );
}
function Save({ onClick, label = "SVG" }) {
  return (
    <button className="btn" onClick={onClick} title={"Download " + label}>
      <Download size={15} />
      {label}
    </button>
  );
}
function Empty({ children }) {
  return <div className="viz-empty muted">{children}</div>;
}
function Title({ text, description, children }) {
  return (
    <div className="viz-title">
      <div>
        <h2>{text}</h2>
        <p className="muted">{description}</p>
      </div>
      <div className="viz-actions">{children}</div>
    </div>
  );
}
function Dot({ c }) {
  return <span className="viz-dot" style={{ background: c.color }} />;
}

// One pass through text references. Source presence is binary for similarity, while
// the hierarchy counts every direct reference, including multiple codes on one passage.
function indexProject(p) {
  const codes = new Map(p.codes.map((c) => [c.id, c]));
  const docs = new Map(p.docs.map((d) => [d.id, d]));
  const bySource = new Map(p.docs.map((d) => [d.id, new Set()]));
  const direct = new Map(p.codes.map((c) => [c.id, []]));
  const children = new Map();
  for (const c of p.codes) {
    let key = c.parentId || "";
    if (!children.has(key)) children.set(key, []);
    children.get(key).push(c);
  }
  for (const s of p.spans) {
    if (!docs.has(s.docId) || !codes.has(s.codeId)) continue;
    bySource.get(s.docId).add(s.codeId);
    direct.get(s.codeId).push(s);
  }
  const totals = new Map(),
    ordered = [];
  function walk(id, depth) {
    let n = direct.get(id).length;
    ordered.push({ c: codes.get(id), depth });
    for (const sub of children.get(id) || []) n += walk(sub.id, depth + 1);
    totals.set(id, n);
    return n;
  }
  for (const root of children.get("") || []) walk(root.id, 0);
  function collect(id) {
    const ids = new Set([id]);
    for (const key of ids)
      for (const c of children.get(key) || []) ids.add(c.id);
    return p.spans.filter((s) => ids.has(s.codeId));
  }
  return { docs, codes, bySource, direct, children, totals, ordered, collect };
}

function Evidence({
  idx,
  id,
  includeChildren = false,
  sourceIds,
  jump,
  onClose,
}) {
  const [max, setMax] = useState(24);
  const c = idx.codes.get(id);
  if (!c) return null;
  const all = includeChildren ? idx.collect(id) : idx.direct.get(id);
  const rows = sourceIds ? all.filter((s) => sourceIds.includes(s.docId)) : all;
  return (
    <div className="viz-evidence">
      <div className="line">
        <h3>
          <Dot c={c} />
          {c.name}{" "}
          <span className="muted"> · {plural(rows.length, "reference")}</span>
        </h3>
        <button className="ico" aria-label="Close references" onClick={onClose}>
          <X size={16} />
        </button>
      </div>
      {rows.length ? (
        <div className="viz-quotes">
          {rows.slice(0, max).map((s) => {
            const doc = idx.docs.get(s.docId);
            if (!doc) return null;
            return (
              <button
                key={s.id}
                data-go-ref={s.id}
                onClick={() => jump(s.docId, s.start, s.end)}
              >
                <b>
                  {doc.title}
                  {s.codeId !== id ? " · " + idx.codes.get(s.codeId)?.name : ""}
                  <ArrowUpRight size={14} />
                </b>
                <span>{doc.content.slice(s.start, s.end)}</span>
              </button>
            );
          })}
          {max < rows.length && (
            <button className="btn" onClick={() => setMax(max + 24)}>
              Show more
            </button>
          )}
        </div>
      ) : (
        <Empty>No text references.</Empty>
      )}
    </div>
  );
}

function useWidth() {
  const el = useRef(null),
    [width, setWidth] = useState(1000);
  useEffect(() => {
    if (!el.current) return;
    const update = () => {
      if (el.current?.clientWidth) setWidth(el.current.clientWidth);
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el.current);
    return () => obs.disconnect();
  }, []);
  return [el, width];
}
function relationshipPairs(idx) {
  const pairMap = new Map();
  for (const group of idx.bySource.values()) {
    const ids = Array.from(group).sort();
    ids.forEach((a, i) => {
      for (let j = i + 1; j < ids.length; j++) {
        const b = ids[j],
          k = a + "|" + b;
        const item = pairMap.get(k) || { from: a, to: b, count: 0 };
        item.count++;
        pairMap.set(k, item);
      }
    });
  }
  return [...pairMap.values()].sort((a, b) => b.count - a.count);
}
function mapGeometry(p, width, compact) {
  const n = p.codes.length,
    ring = !compact && n >= 4 && n <= 10;
  const w = compact ? Math.max(340, width) : Math.max(1000, width);
  const cols = compact ? 2 : Math.min(Math.max(n, 1), Math.floor(w / 212));
  const h = ring
    ? 480
    : Math.max(260, Math.ceil(n / cols) * (compact ? 96 : 113) + 32);
  const bw = compact ? Math.min(184, w / 2 - 16) : 174,
    bh = 52;
  const clamp = (pt) => ({
    x: limit(pt.x, bw / 2 + 5, w - bw / 2 - 5),
    y: limit(pt.y, bh / 2 + 5, h - bh / 2 - 5),
  });
  const pos = new Map();
  for (const [i, c] of p.codes.entries()) {
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
    const old = (compact ? p.mobileNodePositions : p.nodePositions)?.[c.id];
    const base = compact ? p.mobileMapWidth : p.mapWidth,
      prevH = compact ? p.mobileMapHeight : p.mapHeight;
    const initial = ring
      ? {
          x: w / 2 + Math.cos(angle) * (w / 2 - 114),
          y: h / 2 + Math.sin(angle) * (h / 2 - 52),
        }
      : {
          x: (((i % cols) + 0.5) * w) / cols,
          y: ((Math.floor(i / cols) + 0.5) * h) / Math.ceil(n / cols),
        };
    pos.set(
      c.id,
      old && Number.isFinite(old.x) && Number.isFinite(old.y)
        ? clamp({ x: (old.x * w) / (base || w), y: (old.y * h) / (prevH || h) })
        : initial,
    );
  }
  return { w, h, bw, bh, clamp, pos };
}
function RelationshipForm({ p, commit, toast, close }) {
  const [from, setFrom] = useState(p.codes[0]?.id),
    [to, setTo] = useState(p.codes[1]?.id);
  const [label, setLabel] = useState("supports");
  const options = p.codes.map((c) => (
    <option value={c.id} key={c.id}>
      {c.name}
    </option>
  ));
  function submit(e) {
    e.preventDefault();
    if (!label.trim() || !from || !to || from === to)
      return toast("Choose two different codes and name the relationship.");
    if (
      p.relationships.some(
        (r) => r.from === from && r.to === to && r.label === label.trim(),
      )
    )
      return toast("Relationship already exists.");
    const id =
      "rel_" + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36));
    commit((d) => {
      d.relationships.push({ id, from, to, label: label.trim() });
    }, "Relationship added");
    close();
  }
  return (
    <form id="form-new-rel" onSubmit={submit} className="viz-form">
      <label>
        From
        <select
          id="rel-from"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="field"
        >
          {options}
        </select>
      </label>
      <label>
        Relationship
        <input
          id="rel-label"
          required
          value={label}
          maxLength={70}
          onChange={(e) => setLabel(e.target.value)}
          className="field"
        />
      </label>
      <label>
        To
        <select
          id="rel-to"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="field"
        >
          {options}
        </select>
      </label>
      <button className="btn primary" type="submit">
        Add link
      </button>
      <button className="btn" type="button" onClick={close}>
        Cancel
      </button>
    </form>
  );
}

function ConceptMap({ p, idx, commit, jump, toast, ui, setUI }) {
  const [container, width] = useWidth(),
    compact = width < 850;
  const [edit, setEdit] = useState(false),
    [selected, setSelected] = useState(null),
    [drag, setDrag] = useState(null);
  const [threshold, setThreshold] = useState(2);
  const show = ui.mapCooccur !== false;
  const { w, h, bw, bh, clamp, pos } = useMemo(
    () => mapGeometry(p, width, compact),
    [p, width, compact],
  );
  const pairs = useMemo(
    () =>
      show ? relationshipPairs(idx).filter((r) => r.count >= threshold) : [],
    [show, idx, threshold],
  );
  const pointer = useRef(null);
  const current = (id) => (drag && drag.id === id ? drag.pt : pos.get(id));
  const coords = (e) => {
    const svg = e.currentTarget.ownerSVGElement;
    return new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
  };
  function moveNode(id, point) {
    const key = compact ? "mobileNodePositions" : "nodePositions";
    const coords = Object.fromEntries(pos);
    coords[id] = clamp(point);
    commit((d) => {
      d[key] = coords;
      d[compact ? "mobileMapWidth" : "mapWidth"] = w;
      d[compact ? "mobileMapHeight" : "mapHeight"] = h;
    });
  }
  function nodeProps(c, pt) {
    return {
      role: "button",
      tabIndex: 0,
      "aria-label":
        c.name + ". Select to see references. Arrow keys move the node.",
      onKeyDown: (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setSelected(c.id);
          return;
        }
        const dir = {
          ArrowRight: [1, 0],
          ArrowLeft: [-1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        }[e.key];
        if (dir) {
          e.preventDefault();
          moveNode(c.id, { x: pt.x + dir[0] * 10, y: pt.y + dir[1] * 10 });
        }
      },
      onPointerDown: (e) => {
        if (e.button !== 0 || pointer.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const start = coords(e);
        pointer.current = { start, pt, owner: e.pointerId };
      },
      onPointerMove: (e) => {
        const state = pointer.current;
        if (!state || state.owner !== e.pointerId) return;
        const co = coords(e),
          x = co.x - state.start.x,
          y = co.y - state.start.y;
        if (Math.hypot(x, y) < 4 && !state.moved) return;
        state.moved = clamp({ x: state.pt.x + x, y: state.pt.y + y });
        setDrag({ id: c.id, pt: state.moved });
      },
      onPointerUp: (e) => {
        const state = pointer.current;
        if (!state || state.owner !== e.pointerId) return;
        if (state.moved) moveNode(c.id, state.moved);
        else setSelected((prev) => (prev === c.id ? null : c.id));
        setDrag(null);
        pointer.current = null;
      },
      onPointerCancel: () => {
        pointer.current = null;
        setDrag(null);
      },
    };
  }
  const labelPositions = [];
  function edge(r, source = false) {
    const a = current(r.from),
      b = current(r.to);
    if (!a || !b) return null;
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const k =
      1 -
      1 / Math.max(1, Math.abs(dx) / (bw / 2 + 3), Math.abs(dy) / (bh / 2 + 3));
    const label = source ? plural(r.count, "shared source") : r.label;
    const muted = selected && r.from !== selected && r.to !== selected;
    let labelPoint;
    if (!source && !compact && Math.hypot(dx, dy) > 240) {
      const pad = Math.min(label.length, 16) * 3.8 + 8;
      for (const t of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8]) {
        const x = a.x + t * dx,
          y = a.y + t * dy - 6;
        if (x < pad || x > w - pad) continue;
        if (
          p.codes.some(
            (c) =>
              Math.abs(current(c.id).x - x) < bw / 2 + pad &&
              Math.abs(current(c.id).y - y) < bh / 2 + 13,
          )
        )
          continue;
        if (
          labelPositions.some(
            (q) => Math.abs(q.x - x) < q.pad + pad && Math.abs(q.y - y) < 16,
          )
        )
          continue;
        labelPoint = { x, y, pad };
        labelPositions.push(labelPoint);
        break;
      }
    }
    return (
      <g
        key={(source ? "shared-" : "link-") + (r.id || r.from + "|" + r.to)}
        opacity={muted ? 0.14 : 1}
      >
        <title>
          {idx.codes.get(r.from).name +
            " → " +
            idx.codes.get(r.to).name +
            " · " +
            label}
        </title>
        <line
          stroke={source ? "#a1b8bc" : "#127460"}
          strokeDasharray={source ? "5 5" : undefined}
          strokeWidth={source ? Math.min(4, Math.sqrt(r.count)) : 2}
          x1={a.x}
          y1={a.y}
          x2={a.x + dx * k}
          y2={a.y + dy * k}
          markerEnd={source ? undefined : "url(#viz-arrow)"}
        />
        {labelPoint && (
          <text
            x={labelPoint.x}
            y={labelPoint.y}
            fill="#0c695b"
            stroke="#f7faf9"
            strokeWidth="5"
            paintOrder="stroke"
            fontWeight="600"
            textAnchor="middle"
            fontSize="12"
          >
            {short(label, 16)}
          </text>
        )}
      </g>
    );
  }
  return (
    <section className="panel">
      <Title
        text="Concept map"
        description="Drag a code to position it. Select it to read linked passages."
      >
        <button
          className="btn"
          id="btn-reset-layout"
          disabled={!p.codes.length}
          onClick={() =>
            commit((d) => {
              d.nodePositions = {};
              d.mobileNodePositions = {};
            }, "Layout reset")
          }
        >
          <RotateCcw size={15} />
          Auto layout
        </button>
        <Save onClick={() => exportGraphic("concept-map-svg", "concept-map")} />
        <button
          className="btn primary"
          id="btn-open-rel-modal"
          disabled={p.codes.length < 2}
          onClick={() => setEdit(!edit)}
        >
          <Link2 size={16} />
          Add link
        </button>
      </Title>
      {edit && p.codes.length >= 2 && (
        <RelationshipForm
          p={p}
          commit={commit}
          toast={toast}
          close={() => setEdit(false)}
        />
      )}
      <div className="viz-controls">
        <label>
          <input
            type="checkbox"
            id="toggle-cooccur"
            checked={show}
            onChange={(e) => setUI({ mapCooccur: e.target.checked })}
          />{" "}
          Co-occurrence
        </label>
        {show && (
          <>
            <span className="viz-dash" />
            <label>
              Shared by at least{" "}
              <input
                aria-label="Minimum shared sources"
                type="number"
                min="1"
                max={Math.max(2, p.docs.length)}
                value={threshold}
                onChange={(e) =>
                  setThreshold(
                    limit(+e.target.value, 1, Math.max(2, p.docs.length)),
                  )
                }
              />{" "}
              sources
            </label>
          </>
        )}
        <span className="muted">
          {plural(p.relationships.length, "directed link")}
        </span>
      </div>
      <div id="concept-map-stage" ref={container} className="viz-map">
        {!p.codes.length ? (
          <Empty>Create codes in Studio to map relationships.</Empty>
        ) : (
          <svg
            id="concept-map-svg"
            aria-label="Code relationships"
            width={w}
            height={h}
            viewBox={"0 0 " + w + " " + h}
          >
            <defs>
              <marker
                id="viz-arrow"
                markerWidth="7"
                markerHeight="7"
                refX="6"
                refY="3.5"
                orient="auto"
              >
                <path d="M0 0 7 3.5 0 7Z" fill="#127460" />
              </marker>
            </defs>
            {pairs.slice(0, 800).map((r) => edge(r, true))}
            {p.relationships.map((r) => edge(r))}
            {p.codes.map((c) => {
              const pt = current(c.id),
                maxChars = Math.floor((bw - 35) / 7.3);
              const lines =
                c.name.length > maxChars ? [short(c.name, maxChars)] : [c.name];
              if (c.name.length > maxChars) {
                const br = c.name.lastIndexOf(" ", maxChars);
                if (br > 5 && c.name.length <= 2 * maxChars)
                  lines.splice(
                    0,
                    1,
                    c.name.slice(0, br),
                    short(c.name.slice(br + 1), maxChars),
                  );
              }
              return (
                <g
                  className="map-node"
                  data-node-id={c.id}
                  key={c.id}
                  transform={"translate(" + pt.x + "," + pt.y + ")"}
                  {...nodeProps(c, pt)}
                >
                  <title>{c.name}</title>
                  <rect
                    width={bw}
                    height={bh}
                    x={-bw / 2}
                    y={-bh / 2}
                    rx="9"
                    fill="#fff"
                    stroke={selected === c.id ? c.color : "#c6d7d3"}
                    strokeWidth={selected === c.id ? 2 : 1.15}
                  />
                  <rect
                    width="9"
                    height="9"
                    x={-bw / 2 + 13}
                    y={lines.length > 1 ? -18 : -12}
                    rx="3"
                    fill={c.color}
                  />
                  {lines.map((name, i) => (
                    <text
                      key={i}
                      fill="#1c3437"
                      fontWeight="600"
                      fontSize="12"
                      x={-bw / 2 + 29}
                      y={lines.length > 1 ? -10 + i * 13 : -3}
                    >
                      {name}
                    </text>
                  ))}
                  <text
                    fontSize="11"
                    fill="#607476"
                    x={-bw / 2 + 29}
                    y={lines.length > 1 ? 17 : 13}
                  >
                    {plural(idx.totals.get(c.id), "reference")}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
      {pairs.length > 800 && (
        <p className="muted pad">
          Showing the 800 most frequent co-occurrences. Raise the minimum to
          narrow the map.
        </p>
      )}
      {p.relationships.length > 0 && (
        <div id="relationships-list" className="viz-links">
          {p.relationships.map((r) => (
            <div key={r.id}>
              <b>{idx.codes.get(r.from)?.name}</b>
              <ArrowRight size={12} />
              {r.label}
              <ArrowRight size={12} />
              <b>{idx.codes.get(r.to)?.name}</b>
              <button
                data-del-rel={r.id}
                aria-label={"Remove link " + r.label}
                onClick={() =>
                  commit((d) => {
                    d.relationships = d.relationships.filter(
                      (x) => x.id !== r.id,
                    );
                  }, "Relationship removed")
                }
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
      <Evidence
        key={selected}
        id={selected}
        idx={idx}
        includeChildren
        jump={jump}
        onClose={() => setSelected(null)}
      />
    </section>
  );
}

// Recursive weighted bisection preserves area even when a parent has its own coding.
function partition(items, x, y, w, h) {
  if (!items.length) return [];
  if (items.length === 1) return [{ ...items[0], x, y, w, h }];
  const total = items.reduce((s, t) => s + t.n, 0);
  let offset = 1,
    sum = items[0].n;
  while (offset < items.length - 1 && sum + items[offset].n / 2 < total / 2)
    sum += items[offset++].n;
  const fw = w >= h ? (w * sum) / total : w,
    fh = w >= h ? h : (h * sum) / total;
  const dx = w >= h ? fw : 0,
    dy = w >= h ? 0 : fh;
  return [
    ...partition(items.slice(0, offset), x, y, fw, fh),
    ...partition(items.slice(offset), x + dx, y + dy, w - dx, h - dy),
  ];
}
function ink(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16));
  return r * 299 + g * 587 + b * 114 > 154000 ? "#132f32" : "#fff";
}
function Hierarchy({ p, idx, jump }) {
  const [focus, setFocus] = useState(null),
    [selected, setSelected] = useState(null);
  const [el, width] = useWidth();
  const c = idx.codes.get(focus),
    key = c?.id || "";
  const items = (idx.children.get(key) || []).map((k) => ({
    c: k,
    n: idx.totals.get(k.id),
  }));
  if (c && idx.direct.get(c.id).length)
    items.push({ c, n: idx.direct.get(c.id).length, direct: true });
  const parts = partition(
    items.filter((x) => x.n).sort((a, b) => b.n - a.n),
    0,
    0,
    width,
    355,
  );
  const trail = [];
  for (let k = c; k; k = idx.codes.get(k.parentId)) trail.unshift(k);
  function choose(k) {
    setSelected(k.id);
    setFocus(k.id);
  }
  return (
    <section className="panel">
      <Title
        text="Code hierarchy"
        description="Tile area follows text references, including descendants. Select a theme to open its branches."
      >
        <Save
          label="CSV"
          onClick={() =>
            csv("hierarchy", [
              ["Code", "Parent", "Direct references", "Including descendants"],
              ...idx.ordered.map(({ c: k }) => [
                k.name,
                idx.codes.get(k.parentId)?.name || "",
                idx.direct.get(k.id).length,
                idx.totals.get(k.id),
              ]),
            ])
          }
        />
      </Title>
      <div id="treemap-container" className="viz-hierarchy">
        <div>
          <div className="viz-trail">
            <button
              onClick={() => {
                setFocus(null);
                setSelected(null);
              }}
            >
              All codes
            </button>
            {trail.map((k) => (
              <React.Fragment key={k.id}>
                <ChevronRight size={13} />
                <button onClick={() => choose(k)}>{k.name}</button>
              </React.Fragment>
            ))}
          </div>
          <div className="viz-tiles" ref={el}>
            {parts.map((t) => (
              <button
                title={t.c.name + " · " + plural(t.n, "reference")}
                key={t.c.id}
                aria-label={t.c.name + " " + t.n}
                onClick={() => choose(t.c)}
                style={{
                  left: t.x,
                  top: t.y,
                  width: t.w,
                  height: t.h,
                  background: t.c.color,
                  color: ink(t.c.color),
                }}
              >
                {t.w > 55 && t.h > 30 && (
                  <b>{t.direct ? "Direct coding" : t.c.name}</b>
                )}
                {t.w > 32 && t.h > 50 && <strong>{number(t.n)}</strong>}
              </button>
            ))}
            {!parts.length && <Empty>No coded text in this branch.</Empty>}
          </div>
        </div>
        <div className="viz-tree">
          <h3>All codes</h3>
          {idx.ordered.map(({ c: k, depth }) => (
            <button
              key={k.id}
              className={k.id === focus ? "active" : ""}
              style={{ paddingLeft: 10 + Math.min(6, depth) * 15 }}
              onClick={() => choose(k)}
            >
              <Dot c={k} />
              <span>{k.name}</span>
              <b>{number(idx.totals.get(k.id))}</b>
            </button>
          ))}
        </div>
      </div>
      <Evidence
        key={selected}
        id={selected}
        idx={idx}
        includeChildren
        jump={jump}
        onClose={() => setSelected(null)}
      />
    </section>
  );
}

// The source sets contain directly applied codes, regardless of how often each was used.
function jaccard(a, b) {
  let common = 0;
  for (const id of a) if (b.has(id)) common++;
  return common / (a.size + b.size - common);
}
function clustering(docs, bySource) {
  const n = docs.length;
  const matrix = docs.map((a) =>
    docs.map((b) => jaccard(bySource.get(a.id), bySource.get(b.id))),
  );
  if (n < 2) return { matrix, leaves: [], merges: [] };
  const similarities = Array.from(
    { length: n * 2 },
    () => new Float64Array(n * 2),
  );
  matrix.forEach((row, i) => similarities[i].set(row));
  let active = docs.map((doc, id) => ({ id, size: 1, doc, similarity: 1 })),
    num = n,
    merges = [];
  while (active.length > 1) {
    let score = -1,
      first,
      second;
    for (let i = 0; i < active.length; i++)
      for (let j = i + 1; j < active.length; j++) {
        const sim = similarities[active[i].id][active[j].id];
        if (sim > score) {
          score = sim;
          first = active[i];
          second = active[j];
        }
      }
    const node = {
      id: num++,
      left: first,
      right: second,
      similarity: score,
      size: first.size + second.size,
    };
    active = active.filter((k) => k !== first && k !== second);
    for (const k of active)
      similarities[node.id][k.id] = similarities[k.id][node.id] =
        (similarities[first.id][k.id] * first.size +
          similarities[second.id][k.id] * second.size) /
        node.size;
    active.push(node);
    merges.push(node);
  }
  const leaves = [];
  function place(node) {
    if (node.doc) {
      node.y = 30 + leaves.length * 34;
      leaves.push(node);
    } else {
      place(node.left);
      place(node.right);
      node.y = (node.left.y + node.right.y) / 2;
    }
  }
  place(active[0]);
  return { matrix, leaves, merges };
}
const PAGE_SIZE = 150;
function Clusters({ p, idx, setUI }) {
  const [page, setPage] = useState(0);
  const { matrix, leaves, merges, coded, docs, step } = useMemo(() => {
    const coded = p.docs.filter((d) => idx.bySource.get(d.id).size);
    const step = Math.min(
      page,
      Math.max(0, Math.ceil(coded.length / PAGE_SIZE) - 1),
    );
    const docs = coded.slice(step * PAGE_SIZE, (step + 1) * PAGE_SIZE);
    return { ...clustering(docs, idx.bySource), coded, docs, step };
  }, [idx, page, p]);
  const [el, w] = useWidth();
  const width = Math.max(480, w - 12),
    height = docs.length * 34 + 52;
  const x = (node) =>
    node.doc ? 150 : 165 + (1 - node.similarity) * (width - 230);
  const nOmitted = p.docs.length - coded.length;
  return (
    <section className="panel">
      <Title
        text="Source clusters"
        description={
          "Average linkage on shared codes. Jaccard similarity runs from 0 to 1. " +
          (nOmitted ? plural(nOmitted, "uncoded source") + " excluded." : "")
        }
      >
        {docs.length > 1 && (
          <>
            <Save onClick={() => exportGraphic("dendrogram-svg", "clusters")} />
            <Save
              label="CSV"
              onClick={() =>
                csv("jaccard", [
                  ["Source", ...docs.map((d) => d.title)],
                  ...docs.map((d, i) => [d.title, ...matrix[i]]),
                ])
              }
            />
          </>
        )}
      </Title>
      {coded.length > PAGE_SIZE && (
        <div className="viz-controls">
          <label>
            Cluster this group independently{" "}
            <select
              className="field"
              value={step}
              onChange={(e) => setPage(+e.target.value)}
            >
              {Array.from(
                { length: Math.ceil(coded.length / PAGE_SIZE) },
                (_, i) => (
                  <option value={i} key={i}>
                    Sources {1 + i * PAGE_SIZE}–
                    {Math.min((i + 1) * PAGE_SIZE, coded.length)} of{" "}
                    {coded.length}
                  </option>
                ),
              )}
            </select>
          </label>
        </div>
      )}
      {docs.length < 2 ? (
        <Empty>Code at least two sources to compare them.</Empty>
      ) : (
        <div className="viz-two">
          <div>
            <h3>Dendrogram</h3>
            <div className="viz-clip" ref={el}>
              <svg
                width={width}
                height={height}
                viewBox={"0 0 " + width + " " + height}
                id="dendrogram-svg"
                aria-label="Average linkage tree"
              >
                {leaves.map((d) => (
                  <g key={d.id}>
                    <title>{d.doc.title}</title>
                    <text
                      x="139"
                      y={d.y + 4}
                      fill="#234348"
                      fontSize="12"
                      fontWeight="500"
                      textAnchor="end"
                    >
                      {short(d.doc.title, 18)}
                    </text>
                    <circle cx={x(d)} cy={d.y} r="3" fill="#067663" />
                  </g>
                ))}
                {merges.map((m) => (
                  <g key={m.id}>
                    <title>
                      {m.size} sources · Jaccard {m.similarity.toFixed(3)}
                    </title>
                    <path
                      stroke="#26957c"
                      fill="none"
                      strokeWidth="1.7"
                      d={
                        "M" +
                        x(m.left) +
                        " " +
                        m.left.y +
                        " H" +
                        x(m) +
                        " V" +
                        m.right.y +
                        " H" +
                        x(m.right)
                      }
                    />
                  </g>
                ))}
                {[0, 0.25, 0.5, 0.75, 1].map((value) => (
                  <g
                    key={value}
                    transform={
                      "translate(" +
                      x({ similarity: value }) +
                      "," +
                      (height - 42) +
                      ")"
                    }
                  >
                    <path stroke="#b6c4c1" d="M0 0V6" />
                    <text
                      textAnchor="middle"
                      y={20}
                      fontSize="11"
                      fill="#54666a"
                    >
                      {value.toFixed(2)}
                    </text>
                  </g>
                ))}
                <text
                  x="140"
                  y={height - 22}
                  textAnchor="end"
                  fontSize="11"
                  fill="#54666a"
                >
                  Similarity
                </text>
              </svg>
            </div>
          </div>
          <div>
            <h3>Jaccard matrix</h3>
            <p className="muted">Select a score to compare two sources.</p>
            <div className="viz-clip">
              <table id="similarity-table">
                <thead>
                  <tr>
                    <th>Source</th>
                    {docs.map((d, i) => (
                      <th key={d.id} title={d.title}>
                        {i + 1}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {docs.map((a, i) => (
                    <tr key={a.id}>
                      <th title={a.title}>
                        {i + 1}. {short(a.title, 18)}
                      </th>
                      {docs.map((b, j) => (
                        <td key={b.id}>
                          <button
                            title={a.title + " × " + b.title}
                            style={{
                              background:
                                i === j
                                  ? "#f2f6f5"
                                  : "rgba(18,156,126," +
                                    matrix[i][j] * 0.55 +
                                    ")",
                            }}
                            disabled={i === j}
                            onClick={() =>
                              setUI({
                                visual: "compare",
                                compareA: a.id,
                                compareB: b.id,
                              })
                            }
                          >
                            {matrix[i][j].toFixed(2)}
                          </button>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function Compare({ p, idx, jump, setUI, ui }) {
  const [selected, setSelected] = useState(null);
  if (p.docs.length < 2)
    return (
      <section className="panel">
        <Empty>Add two sources to compare their coding.</Empty>
      </section>
    );
  const a = idx.docs.get(ui.compareA) || p.docs[0];
  const b =
    idx.docs.get(ui.compareB) && ui.compareB !== a.id
      ? idx.docs.get(ui.compareB)
      : p.docs.find((d) => d.id !== a.id);
  const first = idx.bySource.get(a.id),
    second = idx.bySource.get(b.id);
  const groups = [[], [], []];
  for (const c of p.codes) {
    if (first.has(c.id) || second.has(c.id))
      groups[first.has(c.id) ? (second.has(c.id) ? 1 : 0) : 2].push(c);
  }
  function change(k, v) {
    const swap = k === "A" ? v === b.id : v === a.id;
    setUI(
      swap
        ? { compareA: b.id, compareB: a.id }
        : { compareA: k === "A" ? v : a.id, compareB: k === "B" ? v : b.id },
    );
    setSelected(null);
  }
  function picker(k, value) {
    return (
      <select
        className="field"
        aria-label={"Source " + k}
        id={"compare-doc-" + k.toLowerCase()}
        value={value}
        onChange={(e) => change(k, e.target.value)}
      >
        {p.docs.map((d) => (
          <option key={d.id} value={d.id}>
            {d.title}
          </option>
        ))}
      </select>
    );
  }
  return (
    <section className="panel">
      <Title
        text="Compare sources"
        description="Directly applied codes and text references for each source."
      />
      <div className="viz-selectors">
        {picker("A", a.id)}
        <span className="muted">vs.</span>
        {picker("B", b.id)}
      </div>
      <div id="compare-diagram-stage" className="viz-compare">
        {groups.map((group, i) => (
          <div key={i}>
            <h3>
              {["Only in " + a.title, "Shared codes", "Only in " + b.title][i]}{" "}
              · {group.length}
            </h3>
            {group.length ? (
              group.map((c) => {
                const count = (d) =>
                  idx.direct.get(c.id).filter((r) => r.docId === d.id).length;
                return (
                  <button key={c.id} onClick={() => setSelected(c.id)}>
                    <Dot c={c} />
                    <span>{c.name}</span>
                    <b>
                      {i === 1
                        ? count(a) + " / " + count(b)
                        : count(i === 0 ? a : b)}
                    </b>
                  </button>
                );
              })
            ) : (
              <Empty>None</Empty>
            )}
          </div>
        ))}
      </div>
      <Evidence
        key={selected}
        id={selected}
        idx={idx}
        jump={jump}
        sourceIds={[a.id, b.id]}
        onClose={() => setSelected(null)}
      />
    </section>
  );
}

function Frequency({ p, idx, jump, search }) {
  const [id, setId] = useState(null),
    [stop, setStop] = useState(true),
    [length, setLength] = useState(2);
  const wordsList = useMemo(() => {
    const extra = new Set(
      "to my at in on is of we so me if by as am us no he an or do it be up go into off our you why yes us all they are for any let get she not can was will has next about well".split(
        " ",
      ),
    );
    return words(p.docs, length, stop)
      .filter((t) => !stop || !extra.has(t.word))
      .map((t) => [t.word, t.count]);
  }, [p.docs, length, stop]);
  const codes = p.codes
    .map((c) => ({ c, n: idx.direct.get(c.id).length }))
    .sort((a, b) => b.n - a.n);
  return (
    <section className="panel">
      <Title
        text="Frequency"
        description="Select a word to search in context or a code to read its passages."
      >
        <Save
          label="Word CSV"
          onClick={() => csv("words", [["Word", "Count"], ...wordsList])}
        />
        <Save
          label="Code CSV"
          onClick={() =>
            csv("code-counts", [
              ["Code", "References"],
              ...codes.map(({ c, n }) => [c.name, n]),
            ])
          }
        />
      </Title>
      <div className="viz-two">
        <div>
          <h3>Top 40 words</h3>
          <div className="viz-controls">
            <label>
              <input
                type="checkbox"
                checked={stop}
                onChange={(e) => setStop(e.target.checked)}
              />{" "}
              Hide common English terms
            </label>
            <label>
              Minimum length{" "}
              <input
                type="number"
                min="1"
                max="20"
                value={length}
                onChange={(e) => setLength(limit(+e.target.value, 1, 20))}
              />
            </label>
          </div>
          <div id="word-cloud-box">
            {wordsList.slice(0, 40).map(([term, n], i) => (
              <button
                data-cw={term}
                key={term}
                title={term + " · " + plural(n, "occurrence")}
                onClick={() => search(term, true)}
                style={{
                  color: PALETTE[i % PALETTE.length],
                  fontSize: 13 + Math.sqrt(n / wordsList[0][1]) * 20,
                }}
              >
                {short(term, 30)}
                <sup>{number(n)}</sup>
              </button>
            ))}
            {!wordsList.length && <Empty>No matching words.</Empty>}
          </div>
        </div>
        <div>
          <h3>Text references by code</h3>
          <div id="code-freq-chart">
            {codes.length ? (
              codes.map(({ c, n }) => (
                <button key={c.id} title={c.name} onClick={() => setId(c.id)}>
                  <span>{c.name}</span>
                  <i>
                    <i
                      style={{
                        background: c.color,
                        width: (100 * n) / Math.max(1, codes[0].n) + "%",
                      }}
                    />
                  </i>
                  <b>{number(n)}</b>
                </button>
              ))
            ) : (
              <Empty>Add codes to view their frequency.</Empty>
            )}
          </div>
        </div>
      </div>
      <Evidence
        key={id}
        id={id}
        idx={idx}
        jump={jump}
        onClose={() => setId(null)}
      />
    </section>
  );
}
export default function Visuals(props) {
  const { p, ui, setUI } = props;
  const idx = useMemo(() => indexProject(p), [p]);
  const selected = TABS.some((t) => t[0] === ui.visual) ? ui.visual : "map";
  const Panel = {
    map: ConceptMap,
    treemap: Hierarchy,
    cluster: Clusters,
    compare: Compare,
    cloud: Frequency,
  }[selected];
  return (
    <div className="view viz">
      <nav aria-label="Visualization" className="tabs">
        {TABS.map(([key, name, Icon]) => (
          <button
            key={key}
            data-vtab={key}
            className={selected === key ? "active" : ""}
            aria-pressed={selected === key}
            onClick={() => setUI({ visual: key })}
          >
            <Icon size={16} />
            {name}
          </button>
        ))}
      </nav>
      <div id={"vpanel-" + selected}>
        <Panel {...props} key={p.id} idx={idx} />
      </div>
    </div>
  );
}
