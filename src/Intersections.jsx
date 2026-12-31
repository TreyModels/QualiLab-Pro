import React, { useMemo, useState } from "react";
import { Download, ArrowUpRight, BookmarkPlus } from "lucide-react";
import { intersect, modes } from "./pairs.js";
import { Popup, Dot, Ico } from "./ui";
import { exportCSV } from "./io";
export default function Intersections({
  p,
  docs,
  ds,
  params,
  change,
  jump,
  open,
  navigate,
}) {
  const mode = params.intersectMode || "source",
    group = params.caseAttr || "",
    level = params.caseLevel || "";
  const [detail, show] = useState(null);
  const [offset, move] = useState(0);
  const [limit, more] = useState(24);
  const { groups, names, locations, get, tabulate } = useMemo(
    () => intersect(p, docs, mode, group, level),
    [p, docs, mode, group, level],
  );
  const attrs = [...new Set(p.cases.flatMap((c) => Object.keys(c.attrs)))],
    levels = [...new Set(p.cases.map((c) => c.attrs[group] || ""))];
  const select = p.codes.filter(
    (c) =>
      (!params.codedOnly || locations.get(c.id).length) &&
      names
        .get(c.id)
        .toLocaleLowerCase()
        .includes((params.codeText || "").toLocaleLowerCase()),
  );
  const first = offset >= select.length ? 0 : offset;
  const visible = select.slice(first, first + 30);
  const data = detail ? get(...detail, true) : [];
  const unit = mode === "case" ? "cases" : "sources";
  const update = (patch) => {
    show(null);
    move(0);
    change(patch);
  };
  const empty = mode === "case" && !p.cases.length;
  const total = Math.max(1, ...select.map((c) => locations.get(c.id).length));
  return (
    <div id="cross-codes" className="panel pad">
      <div className="line wrap heading">
        <div>
          <h2>Code intersections</h2>
          <p className="muted">
            Count each of the {groups.length} eligible {unit} once per pair.
            Select a cell to inspect the passages.
          </p>
        </div>
        <div className="row wrap">
          <select
            id="cross-mode"
            aria-label="Count by"
            value={mode}
            onChange={(e) => update({ intersectMode: e.target.value })}
          >
            {Object.entries(modes).map(([k, t]) => (
              <option value={k} key={k}>
                {t}
              </option>
            ))}
          </select>
          <button
            className="btn"
            id="cross-export"
            disabled={!select.length || !groups.length}
            onClick={() => exportCSV("intersections_" + mode, tabulate(select))}
          >
            <Download />
            CSV
          </button>
        </div>
      </div>
      {empty ? (
        <div className="ev-blank">
          <h3>Group your sources into cases first</h3>
          <p className="muted">
            For example, link both interviews with the same participant to one
            case.
          </p>
          <button className="btn" onClick={() => navigate("groups")}>
            Open Cases <ArrowUpRight />
          </button>
        </div>
      ) : (
        <>
          <div className="row wrap cross-options">
            <input
              id="cross-search"
              type="search"
              placeholder="Filter code paths"
              aria-label="Filter code paths"
              value={params.codeText || ""}
              onChange={(e) => update({ codeText: e.target.value })}
            />
            <label>
              <input
                type="checkbox"
                checked={!!params.codedOnly}
                onChange={(e) => update({ codedOnly: e.target.checked })}
              />{" "}
              Hide unused codes
            </label>
            {mode === "case" && (attrs.length > 0 || group) && (
              <>
                <select
                  id="cross-attr"
                  aria-label="Case attribute"
                  value={group}
                  onChange={(e) =>
                    update({ caseAttr: e.target.value, caseLevel: "" })
                  }
                >
                  <option value="">All case attributes</option>
                  {[...new Set([...attrs, ...(group ? [group] : [])])].map(
                    (t) => (
                      <option key={t}>{t}</option>
                    ),
                  )}
                </select>
                {group && (
                  <select
                    id="cross-level"
                    value={level}
                    aria-label="Case attribute value"
                    onChange={(e) => update({ caseLevel: e.target.value })}
                  >
                    <option value="">All values</option>
                    {[
                      ...new Set([
                        ...levels,
                        ...(level ? [level.slice(1)] : []),
                      ]),
                    ].map((t) => (
                      <option value={"v" + t} key={t}>
                        {t || "Missing"}
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}
            <span className="grow" />
            {select.length > 30 && (
              <div className="row">
                <button
                  className="btn"
                  disabled={!first}
                  onClick={() => move(first - 30)}
                >
                  Previous
                </button>
                {first + 1}–{first + visible.length} of {select.length}
                <button
                  className="btn"
                  disabled={first + 30 >= select.length}
                  onClick={() => move(first + 30)}
                >
                  Next
                </button>
              </div>
            )}
          </div>
          <p className="muted cross-tips">
            {
              {
                case: "Both codes must occur in the same case, even across different sources. Scope restricts the sources that contribute.",
                source:
                  "Both codes must occur somewhere in the same source. Repeated mentions count once.",
                overlap:
                  "Both codes must cover shared text in a source. Adjacent passages do not overlap.",
              }[mode]
            }{" "}
            The diagonal counts {unit} with that direct code. Child codes are
            separate.
            {select.length > 30
              ? " Columns show 30 codes at a time. CSV includes every matching code."
              : ""}
          </p>
          {!select.length ? (
            <p className="empty">No matching codes.</p>
          ) : !groups.length ? (
            <p className="empty">No eligible {unit} in this scope.</p>
          ) : (
            <div className="gridscroll scroll">
              <table className="dtable heat" id="cross-grid">
                <thead>
                  <tr>
                    <th>Direct code</th>
                    {visible.map((c) => (
                      <th scope="col" title={names.get(c.id)} key={c.id}>
                        {c.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {select.map((a) => (
                    <tr key={a.id}>
                      <td title={names.get(a.id)}>
                        <Dot c={a} />
                        {a.name}
                      </td>
                      {visible.map((b) => {
                        const n = get(a.id, b.id),
                          self = a.id === b.id,
                          label =
                            names.get(a.id) +
                            (self ? "" : " × " + names.get(b.id));
                        return (
                          <td key={b.id}>
                            <button
                              className="matrix-cell"
                              aria-label={label + " · " + n + " " + unit}
                              data-cross={a.id + "|" + b.id}
                              title={label}
                              disabled={!n}
                              onClick={() => {
                                show([a.id, b.id]);
                                more(24);
                              }}
                              style={{
                                background: self
                                  ? "#e4e9ed"
                                  : n
                                    ? "rgba(28,155,126," +
                                      (0.09 + (0.4 * n) / total) +
                                      ")"
                                    : "#f6f9f9",
                                fontWeight: self ? 680 : 540,
                              }}
                            >
                              {n}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {detail && (
            <Popup
              wide
              id="cross-detail"
              close={() => show(null)}
              title={
                names.get(detail[0]) +
                (detail[0] === detail[1] ? "" : " × " + names.get(detail[1]))
              }
            >
              <p className="muted">
                {data.length} {unit} · One matching example per{" "}
                {mode === "case" ? "case" : "source"}. Select a quotation to
                read it in context.
              </p>
              {data.slice(0, limit).map((x) => (
                <section className="cross-group" key={x.id}>
                  <h3>{x.title}</h3>
                  {x.pair.map((s) => (
                    <div key={s.id} className="line">
                      <button
                        className="cross-quote"
                        onClick={() => {
                          show(null);
                          jump(s.docId, s.start, s.end);
                        }}
                      >
                        <span>
                          {names.get(s.codeId)}
                          {mode === "case"
                            ? " · " + ds.get(s.docId).title
                            : ""}{" "}
                          <ArrowUpRight />
                        </span>
                        {ds.get(s.docId).content.slice(s.start, s.end)}
                      </button>
                      <Ico
                        title="Add to finding"
                        Icon={BookmarkPlus}
                        data-cross-cite={s.id}
                        onClick={() => {
                          show(null);
                          open({ kind: "cite", spanId: s.id });
                        }}
                      />
                    </div>
                  ))}
                </section>
              ))}
              {data.length > limit && (
                <button className="btn" onClick={() => more(limit + 48)}>
                  Show more
                </button>
              )}
            </Popup>
          )}
        </>
      )}
    </div>
  );
}
