import React, { useMemo, useRef, useState } from "react";
import { Download, FileUp } from "lucide-react";
import { validate, pathOf, idMap } from "./model.js";
import { exportCSV } from "./io.js";
import { matchRatings, summarize, statistics } from "./compare.js";
import "./comparison.css";

const pct = (v) => (v === null ? "N/A" : v.toFixed(1) + "%");
const score = (v) => (v === null ? "N/A" : v.toFixed(2));
const mark = (v) => (v === true ? "✓" : v === false ? "×" : "?");
const labels = ["Both coded", "A only", "B only", "Neither"];
function exportResults(result, docs, codes, characters) {
  const mode = characters ? "UTF-16 code units" : "Source presence";
  const rows = [
    [
      "Unit",
      "Code path",
      "Source",
      "A present",
      "B present",
      ...labels,
      "Units",
      "Agreement (%)",
      "Cohen kappa",
      "Krippendorff alpha",
    ],
  ];
  for (const r of result.rows) {
    const name = pathOf(r.code, codes);
    r.cells.forEach(({ a, b, counts }, i) => {
      const stats = statistics(counts || [0, 0, 0, 0]);
      rows.push([
        mode,
        name,
        docs[i].title,
        a,
        b ?? "Unrated",
        ...(counts || ["", "", "", ""]),
        stats.n,
        stats.pct,
        stats.kappa,
        stats.alpha,
      ]);
    });
  }
  rows.push([
    mode,
    "Overall",
    "All rated pairs",
    "",
    "",
    ...result.total,
    result.n,
    result.pct,
    result.kappa,
    result.alpha,
  ]);
  exportCSV("agreement-" + (characters ? "characters" : "sources"), rows);
}

export default function Comparison({ p, docs, commit, toast, params, change }) {
  const characters = !!params?.characters;
  const setCharacters = (characters) => change({ characters });
  const [page, setPage] = useState(0),
    [section, setSection] = useState(0);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef(null);
  const active = useRef(null);
  active.current = p;
  const codes = useMemo(() => idMap(p.codes), [p.codes]);
  const result = useMemo(
    () => summarize(p, docs, characters),
    [p, docs, characters],
  );
  const pairs = p.codes.length * docs.length;
  const rowLimit = 50,
    colLimit = 25;
  const finalRow = Math.max(0, Math.ceil(p.codes.length / rowLimit) - 1),
    finalCol = Math.max(0, Math.ceil(docs.length / colLimit) - 1);
  const offset = Math.min(page, finalCol) * colLimit,
    r = Math.min(section, finalRow) * rowLimit;
  const pageDocs = docs.slice(offset, offset + colLimit),
    pageRows = result.rows.slice(r, r + rowLimit);
  async function importB(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setLoading(true);
    try {
      const other = validate(JSON.parse(await file.text()));
      if (active.current !== p || !fileRef.current) return;
      const { values, intervals } = matchRatings(p, other, docs);
      const n = Object.keys(values).length;
      if (!n)
        return toast(
          "No unambiguous matches for source title, identical text and full code path.",
        );
      if (
        !window.confirm(
          "Replace coder B in this scope with “" +
            other.name +
            "”?\n\n" +
            n +
            " of " +
            pairs +
            " source/code pairs match. " +
            (pairs - n) +
            " unmatched or ambiguous pairs will be unrated. Coder A stays unchanged.",
        )
      )
        return;
      commit(
        (draft) => {
          draft.coderB ??= {};
          const next = { ...draft.coderBRanges };
          for (const doc of docs)
            for (const c of draft.codes) {
              const key = doc.id + "|" + c.id;
              delete next[key];
              delete draft.coderB[key];
            }
          Object.assign(draft.coderB, values);
          draft.coderBRanges = Object.assign(next, intervals);
        },
        "Imported " + n + " coder B ratings",
      );
    } catch (error) {
      toast("Comparison import failed. " + error.message);
    } finally {
      setLoading(false);
    }
  }
  function toggle(key) {
    commit((d) => {
      if (d.coderB[key] === false) delete d.coderB[key];
      else d.coderB[key] = !d.coderB[key];
      if (d.coderBRanges) delete d.coderBRanges[key];
    }, "Updated coder B");
  }
  return (
    <section className="cmp-irr">
      <div className="cmp-line">
        <div>
          <h2>Inter-coder agreement</h2>
          <p>
            Compare your direct coding (A) with a second coder (B). Unrated
            pairs are excluded.
          </p>
        </div>
        <div className="cmp-buttons">
          <button
            id="compare-backup"
            className="btn"
            disabled={loading || !pairs}
            onClick={() => fileRef.current.click()}
          >
            <FileUp size={15} />
            {loading ? "Reading…" : "Load coder B from JSON"}
          </button>
          <input
            type="file"
            id="b-file"
            accept=".json"
            ref={fileRef}
            hidden
            onChange={importB}
          />
          <button
            id="agreement-csv"
            className="btn"
            disabled={!pairs}
            onClick={() => exportResults(result, docs, codes, characters)}
          >
            <Download size={15} />
            CSV
          </button>
        </div>
      </div>
      <div className="cmp-line">
        <select
          className="field"
          id="agreement-mode"
          aria-label="Comparison unit"
          value={characters ? "characters" : "sources"}
          onChange={(e) => setCharacters(e.target.value === "characters")}
        >
          <option value="sources">Presence per source</option>
          <option value="characters">Character intervals</option>
        </select>
        <span id="rated">
          {result.rated} of {pairs} pairs rated
        </span>
      </div>
      <div className="cmp-stats">
        {[
          ["Agreement", "pct", pct(result.pct)],
          ["Cohen’s κ", "kappa", score(result.kappa)],
          ["Krippendorff’s α", "alpha", score(result.alpha)],
          [
            characters ? "UTF-16 units" : "Rated pairs",
            "count",
            result.n.toLocaleString("en-US"),
          ],
        ].map(([name, id, v]) => (
          <div key={id}>
            <span>{name}</span>
            <strong id={"irr-overall-" + id}>{v}</strong>
          </div>
        ))}
      </div>
      <p>
        {characters
          ? "Load a second project to compare coded ranges. Overlapping ranges of the same code are merged. Each UTF-16 unit counts once per code, including uncoded text. Longer sources contribute more. Manual ratings have no range data."
          : "Select B to cycle through present (✓), absent (×) and unrated (?). A manual change clears imported intervals for that pair."}
      </p>
      {characters && result.rated > 0 && (
        <div className="cmp-totals">
          {labels.map((name, i) => (
            <span key={name}>
              {name} <b>{result.total[i].toLocaleString("en-US")}</b>
            </span>
          ))}
        </div>
      )}
      {!!pairs && (finalCol > 0 || finalRow > 0) && (
        <div className="cmp-line">
          <div className="cmp-buttons">
            {finalCol > 0 && (
              <select
                className="field"
                aria-label="Source columns"
                value={offset / colLimit}
                onChange={(e) => setPage(+e.target.value)}
              >
                {Array.from({ length: finalCol + 1 }, (_, n) => (
                  <option value={n} key={n}>
                    Sources {n * colLimit + 1}–
                    {Math.min((n + 1) * colLimit, docs.length)} of {docs.length}
                  </option>
                ))}
              </select>
            )}
            {finalRow > 0 && (
              <select
                className="field"
                aria-label="Code rows"
                value={r / rowLimit}
                onChange={(e) => setSection(+e.target.value)}
              >
                {Array.from({ length: finalRow + 1 }, (_, n) => (
                  <option value={n} key={n}>
                    Codes {n * rowLimit + 1}–
                    {Math.min((n + 1) * rowLimit, p.codes.length)} of{" "}
                    {p.codes.length}
                  </option>
                ))}
              </select>
            )}
          </div>
          <span className="muted">Statistics and CSV include all pages.</span>
        </div>
      )}
      {!pairs ? (
        <p>Add sources and codes before comparing.</p>
      ) : (
        <div className="cmp-wrap">
          <table id="irr-table">
            <thead>
              <tr>
                <th>Code</th>
                {pageDocs.map((d) => (
                  <th key={d.id} title={d.title}>
                    {d.title}
                    <small>{characters ? "Agreement" : "A / B"}</small>
                  </th>
                ))}
                <th>Agree</th>
                <th>κ</th>
                <th>α</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.code.id}>
                  <th title={pathOf(r.code, codes)}>
                    <span style={{ background: r.code.color }} />
                    {pathOf(r.code, codes)}
                  </th>
                  {r.cells
                    .slice(offset, offset + colLimit)
                    .map(({ key, a, b, counts }, i) => {
                      const title = pageDocs[i].title + " · " + r.code.name;
                      const cls = !counts
                        ? "unrated"
                        : counts[1] + counts[2]
                          ? "disagree"
                          : "agree";
                      return (
                        <td key={key}>
                          {characters ? (
                            <span
                              className={"cmp-cell " + cls}
                              title={
                                counts
                                  ? labels
                                      .map((k, j) => k + " " + counts[j])
                                      .join(", ")
                                  : "No interval data"
                              }
                            >
                              {counts ? pct(statistics(counts).pct) : "N/A"}
                            </span>
                          ) : (
                            <span className={"cmp-cell " + cls}>
                              {mark(a)} /{" "}
                              <button
                                aria-label={
                                  title +
                                  " · Coder B " +
                                  (b === undefined
                                    ? "unrated"
                                    : b
                                      ? "present"
                                      : "absent")
                                }
                                data-irr-key={key}
                                className="irr-toggle-b"
                                onClick={() => toggle(key)}
                              >
                                {mark(b)}
                              </button>
                            </span>
                          )}
                        </td>
                      );
                    })}
                  <td>{pct(r.pct)}</td>
                  <td>{score(r.kappa)}</td>
                  <td>{score(r.alpha)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>
        Overall scores pool rated units across codes. N/A indicates no
        observations or no variation for a chance-corrected score.
      </p>
    </section>
  );
}
