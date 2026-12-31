import React, { useState, useMemo } from "react";
import {
  Plus,
  BookMarked,
  ArrowUpRight,
  CircleAlert,
  NotebookPen,
  ArrowRight,
  BookmarkPlus,
  FileDown,
  Search,
  Quote,
  Pencil,
  Check,
  Filter,
  X,
  BarChart3,
  FileText,
  ClipboardList,
  UsersRound,
  BookOpen,
  Scale,
  ChevronRight,
  ArrowLeft,
} from "lucide-react";
import { Popup, Form, Actions, Ico, Options, Dot } from "./ui";
import { requireData, uid } from "./model";
import { download, exportCSV } from "./io";
import {
  stances,
  makeFinding,
  indexEvidence,
  issue,
  inspect,
  candidateSpans,
  sameQuote,
  demoFinding,
  packetData,
} from "./evidence";
import "./findings.css";
const lookup = (p, id) => p.findings.find((f) => f.id === id);
const style = (e) => (
  <span className={"ev-pill " + e.stance}>{stances[e.stance]}</span>
);
const clean = (s) => s.trim();
const initial = (id) => ({
  findingId: id,
  ftab: "evidence",
  fsearch: "",
  ffilter: "",
  fromFinding: null,
  fcandidates: {},
});
function jumpFrom(v, f, e) {
  v.jump(e.docId, e.start, e.end);
  v.setUI({ fromFinding: f.id });
}
function titleValid(p, title, id) {
  requireData(title.trim(), "Give the finding a title.");
  requireData(
    !p.findings.some(
      (f) =>
        f.id !== id &&
        f.title.trim().toLowerCase() === title.trim().toLowerCase(),
    ),
    "A finding already has that title.",
  );
}
function titleField(f) {
  return (
    <label>
      Finding
      <input
        id="claim-title"
        name="title"
        className="field"
        placeholder="What does the evidence suggest?"
        defaultValue={f?.title}
        required
        maxLength={500}
      />
    </label>
  );
}
export function FindingModal(v) {
  const { p, modal, open, close, commit, navigate, ui, setUI } = v;
  const idx = useMemo(() => indexEvidence(p), [p]);
  const [selected, select] = useState(
    modal.fid || lookup(p, ui.findingId)?.id || p.findings[0]?.id || "",
  );
  const [alias, setAlias] = useState(false);
  const fixed = lookup(p, modal.fid),
    f = lookup(p, selected);
  const [format, setFormat] = useState("html");
  if (modal.kind === "finding") {
    const stats = fixed && inspect(fixed, idx),
      eligible = stats?.valid.length > 0 && !stats?.flagged;
    return (
      <Popup title={fixed ? "Edit finding" : "New finding"} close={close} wide>
        <Form
          id="finding-form"
          submit={({ title, body, reviewed }) => {
            titleValid(p, title, fixed?.id);
            const id = fixed?.id || uid("f");
            commit(
              (a) => {
                if (!fixed)
                  a.findings.unshift({
                    ...makeFinding(clean(title), clean(body)),
                    id,
                  });
                else
                  Object.assign(lookup(a, id), {
                    title: clean(title),
                    body: clean(body),
                    state: eligible && reviewed ? "reviewed" : "draft",
                  });
              },
              fixed ? "Finding updated" : "Finding created",
            );
            navigate(
              "findings",
              fixed
                ? { findingId: id, fsearch: "" }
                : { ...initial(id), ftab: "browse" },
            );
          }}
        >
          {titleField(fixed)}
          <label>
            Interpretation{" "}
            <textarea
              id="claim-body"
              className="field"
              name="body"
              rows={5}
              defaultValue={fixed?.body}
              placeholder="Who does the claim apply to? Where might it break down?"
            />
          </label>
          {fixed && (
            <label className="ev-check">
              <input
                type="checkbox"
                disabled={!eligible}
                name="reviewed"
                defaultChecked={eligible && fixed.state === "reviewed"}
              />
              Mark as reviewed
            </label>
          )}
          <p className="muted">
            {eligible
              ? "Adding or editing evidence returns this finding to draft."
              : "Attach a current quotation and resolve any flags before marking this finding reviewed."}
          </p>
          <Actions
            label={fixed ? "Save changes" : "Create finding"}
            remove={
              fixed
                ? () => {
                    if (
                      confirm(
                        "Delete this finding and its evidence notes? The original codes and passages will stay.",
                      )
                    ) {
                      commit(
                        (a) =>
                          (a.findings = a.findings.filter(
                            (x) => x.id !== fixed.id,
                          )),
                        "Finding deleted",
                      );
                      setUI(initial(null));
                      close();
                    }
                  }
                : null
            }
          />
        </Form>
      </Popup>
    );
  }
  if (modal.kind === "packet" && fixed) {
    const stats = inspect(fixed, idx);
    return (
      <Popup title="Export evidence" close={close}>
        <h3>{fixed.title}</h3>
        <p className="muted">
          {fixed.evidence.length} quotations · {stats.sources.length} current
          sources{stats.flagged ? " · " + stats.flagged + " flagged" : ""}
        </p>
        <label>
          Format
          <select
            id="packet-format"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            className="field"
          >
            <option value="html">Interactive review · HTML</option>
            <option value="csv">Evidence table · CSV</option>
          </select>
        </label>
        <p className="muted">
          {format === "html"
            ? "An offline file with quotations, review notes and a source exclusion test. Open in a browser and print or save as PDF."
            : "One row per saved quotation, including code path, source, offsets, rationale and review status."}
        </p>
        <label className="ev-check">
          <input
            id="packet-alias"
            type="checkbox"
            checked={alias}
            onChange={(e) => setAlias(e.target.checked)}
          />
          Replace source titles with numbered labels
        </label>
        <p className="ev-warn">
          The file includes the claim, quotation text and your notes, including
          flagged material. Check these for identifying details before sharing.
        </p>
        <button
          className="btn primary"
          id="packet-save"
          onClick={() => {
            const data = packetData(p, fixed, idx, alias);
            if (format === "html")
              download(
                "Evidence-review.html",
                data.html,
                "text/html;charset=utf-8",
              );
            else exportCSV("Evidence-review", data.csv);
            close();
          }}
        >
          <FileDown />
          Download {format.toUpperCase()}
        </button>
      </Popup>
    );
  }
  const editing = modal.kind === "review-evidence";
  const old = editing
    ? fixed?.evidence.find((e) => e.spanId === modal.spanId)
    : null;
  const current = idx.cite(modal.spanId),
    delta = old ? issue(old, idx) : "";
  const existing = f?.evidence.find(
    (e) => e.spanId === modal.spanId || (current && sameQuote(e, current)),
  );
  const blocked = !!existing && !editing;
  const shown = old || current;
  if (!shown)
    return (
      <Popup title="Reference unavailable" close={close}>
        <p>This passage is no longer in the project.</p>
      </Popup>
    );
  const remove = () => {
    if (
      confirm(
        "Remove this quotation and rationale from this finding? The source and its coding will remain.",
      )
    ) {
      commit((a) => {
        const obj = lookup(a, fixed.id);
        obj.evidence = obj.evidence.filter((e) => e.spanId !== modal.spanId);
        obj.state = "draft";
      }, "Evidence removed");
      close();
    }
  };
  return (
    <Popup
      title={editing ? "Review evidence" : "Add to finding"}
      close={close}
      wide
    >
      <Form
        id="cite-form"
        submit={({ title, stance, note, refresh }) => {
          if (!f) titleValid(p, title);
          const target = f || makeFinding(clean(title));
          const changed = !!refresh && !!current;
          const item = {
            ...(editing && !changed ? old : current),
            stance,
            note: clean(note),
          };
          requireData(
            !blocked &&
              !target.evidence.some(
                (e) => e.spanId !== item.spanId && sameQuote(e, item),
              ),
            "This quotation is already in the finding.",
          );
          commit(
            (a) => {
              if (!f) a.findings.unshift(target);
              const t = lookup(a, target.id);
              if (editing)
                t.evidence = t.evidence.map((e) =>
                  e.spanId === item.spanId ? item : e,
                );
              else t.evidence.push(item);
              t.state = "draft";
            },
            editing ? "Evidence updated" : "Evidence saved",
          );
          if (editing) {
            close();
            return;
          }
          if (modal.keep) {
            setUI({ findingId: target.id });
            close();
          } else navigate("findings", initial(target.id));
        }}
      >
        {!editing && (
          <label>
            Save to
            <select
              className="field"
              id="cite-target"
              value={selected}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">New finding</option>
              <Options
                items={p.findings.map((r) => ({ id: r.id, name: r.title }))}
              />
            </select>
          </label>
        )}
        {!f && titleField()}
        <div className="ev-snapshot">
          <span>
            {shown.source} · {shown.path}
          </span>
          <blockquote>{shown.quote}</blockquote>
        </div>
        {delta && (
          <div className="ev-warn">
            <b>{delta}</b>
            {current && current.docId === old.docId ? (
              <>
                <p>
                  Current reference · {current.source} · {current.path}
                </p>
                <blockquote>{current.quote}</blockquote>
                <label className="ev-check">
                  <input id="refresh-quote" type="checkbox" name="refresh" />
                  Replace the saved quotation with this version
                </label>
              </>
            ) : (
              <p>
                Keep the saved quotation for review or remove it. This item is
                excluded from current counts.
              </p>
            )}
          </div>
        )}
        {blocked ? (
          <div className="ev-warn">
            <p>
              This quotation is already attached. Edit its role or choose a
              different finding.
            </p>
            <button
              type="button"
              className="btn"
              id="cite-existing"
              onClick={() =>
                open({
                  kind: "review-evidence",
                  spanId: existing.spanId,
                  fid: f.id,
                })
              }
            >
              Review quotation
            </button>
          </div>
        ) : (
          <>
            <fieldset className="ev-stance">
              <legend>How does it relate to the finding?</legend>
              {Object.entries(stances).map(([k, t]) => (
                <label key={k} className={k}>
                  <input
                    type="radio"
                    name="stance"
                    value={k}
                    defaultChecked={k === (old?.stance || "support")}
                  />
                  {t}
                </label>
              ))}
            </fieldset>
            <label>
              Rationale
              <textarea
                id="cite-note"
                name="note"
                rows={3}
                className="field"
                defaultValue={old?.note}
                placeholder="Why does this passage matter?"
              />
            </label>
            <Actions
              label={
                editing
                  ? "Save review"
                  : modal.keep
                    ? "Add evidence"
                    : "Save & view"
              }
              remove={editing ? remove : null}
            />
          </>
        )}
      </Form>
    </Popup>
  );
}
function Exclusion({ f, stats, v }) {
  const { p, setUI } = v;
  const [omit, set] = useState("");
  const x = stats.sources.find((x) => x.id === omit);
  const unheard = p.docs.filter(
    (d) => !stats.sources.some((s) => s.id === d.id),
  );
  const browse = (doc = "") =>
    setUI({ ftab: "browse", fcandidates: { doc, unheard: !doc } });
  return (
    <div className="ev-review">
      <div className="ev-box">
        <h3>
          <Scale /> If one source were missing
        </h3>
        <p className="muted">
          Count each source once per position. A source can appear on both
          sides. Use this to see how the finding depends on a single account.
        </p>
        <label>
          Exclude a source
          <select
            className="field"
            id="omit-source"
            value={x ? omit : ""}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">None · all current sources</option>
            <Options items={stats.sources} />
          </select>
        </label>
        <div id="remaining-sources" role="status" className="ev-scores">
          <div>
            <b>{x ? x.withoutSupport : stats.supports}</b> Supporting sources
          </div>
          <div>
            <b>{x ? x.withoutChallenge : stats.challenges}</b> Challenging
            sources
          </div>
        </div>
        {x && (
          <p className="muted">
            {x.support + x.challenge + x.context} quotations temporarily
            excluded. Your finding is unchanged.
          </p>
        )}
      </div>
      <div className="ev-box">
        <h3>
          <ClipboardList /> Questions for review
        </h3>
        {stats.notes.length ? (
          <ul>
            {stats.notes.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        ) : (
          <p>
            Support and counterexamples are both documented. Would another
            interpretation explain these passages?
          </p>
        )}
        <button
          className="btn"
          onClick={() => v.open({ kind: "finding", fid: f.id })}
        >
          Revise finding <ArrowRight />
        </button>
      </div>
      <div className="ev-box ev-all">
        <div className="line wrap">
          <h3>
            <UsersRound /> Sources without current evidence · {unheard.length}
          </h3>
          <button className="btn" onClick={() => browse()}>
            Review uncited sources <ArrowRight />
          </button>
        </div>
        <p className="muted">
          An uncited source may be irrelevant or uncoded. Its absence alone
          tells you little about the claim.
        </p>
        <div className="ev-tags">
          {unheard.map((d) => (
            <button
              key={d.id}
              onClick={() =>
                p.spans.some((s) => s.docId === d.id)
                  ? browse(d.id)
                  : jumpFrom(v, f, { docId: d.id })
              }
            >
              {d.title}
              <ArrowUpRight />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
function Browse({ v, f, idx }) {
  const { p, ui, setUI, open } = v;
  const opt = ui.fcandidates || {};
  const [limit, expand] = useState(32);
  function update(patch) {
    expand(32);
    setUI({ fcandidates: { ...opt, ...patch } });
  }
  const results = useMemo(
    () => candidateSpans(p, idx, f, { ...opt, unseen: true }),
    [p, f, opt, idx],
  );
  const groups = [
    ...p.sets.map((g) => ({ ...g, name: "Set · " + g.name })),
    ...p.cases.map((g) => ({ ...g, name: "Case · " + g.name })),
  ];
  return (
    <>
      <div className="ev-filters">
        <div className="ev-search">
          <Search />
          <input
            id="cite-search"
            value={opt.q || ""}
            placeholder="Find words, codes or sources"
            aria-label="Find uncited evidence"
            type="search"
            onChange={(e) => update({ q: e.target.value })}
          />
        </div>
        <select
          id="cite-code"
          aria-label="Filter by code"
          value={opt.code || ""}
          onChange={(e) => update({ code: e.target.value })}
        >
          <option value="">All code branches</option>
          {p.codes.map((c) => (
            <option key={c.id} value={c.id}>
              {idx.names.get(c.id)}
            </option>
          ))}
        </select>
        <select
          id="cite-source"
          aria-label="Filter by source"
          value={opt.doc || ""}
          onChange={(e) => update({ doc: e.target.value })}
        >
          <option value="">All sources</option>
          <Options items={p.docs} />
        </select>
        {!!groups.length && (
          <select
            id="cite-group"
            aria-label="Filter by case or set"
            value={opt.group || ""}
            onChange={(e) => update({ group: e.target.value })}
          >
            <option value="">All cases and sets</option>
            <Options items={groups} />
          </select>
        )}
      </div>
      <div className="line wrap ev-summary">
        <span aria-live="polite">{results.length} uncited references</span>
        <label>
          <input
            type="checkbox"
            id="unheard"
            checked={!!opt.unheard}
            onChange={(e) => update({ unheard: e.target.checked })}
          />{" "}
          Only uncited sources
        </label>
        <button onClick={() => setUI({ fcandidates: {} })}>
          Clear filters
        </button>
      </div>
      {results.slice(0, limit).map((s) => {
        const d = idx.docs.get(s.docId);
        return (
          <article className="ev-row" key={s.id}>
            <div className="ev-rowhead">
              <button className="ev-source" onClick={() => jumpFrom(v, f, s)}>
                {d.title}
                <ArrowUpRight />
              </button>
              <span className="ev-code">
                <Dot c={idx.codes.get(s.codeId)} />
                {idx.names.get(s.codeId)}
              </span>
            </div>
            <div className="line ev-browse">
              <blockquote>{d.content.slice(s.start, s.end)}</blockquote>
              <button
                className="btn"
                data-add-cite={s.id}
                onClick={() =>
                  open({ kind: "cite", fid: f.id, spanId: s.id, keep: true })
                }
              >
                <BookmarkPlus />
                Add
              </button>
            </div>
          </article>
        );
      })}
      {results.length > limit && (
        <button className="btn ev-show" onClick={() => expand(limit + 48)}>
          Show more · {results.length - limit} remaining
        </button>
      )}
      {!results.length && (
        <div className="ev-blank">
          <h3>{p.spans.length ? "No more matches" : "Code a passage first"}</h3>
          <p className="muted">
            {p.spans.length
              ? "Try a different filter or return to the evidence tab."
              : "Open Studio and select the words you want to cite."}
          </p>
          <button
            className="btn"
            onClick={() => v.navigate("coding", { mode: "text" })}
          >
            Open Studio <ArrowRight />
          </button>
        </div>
      )}
    </>
  );
}
function Saved({ f, v, stats, idx }) {
  const { ui, setUI, open } = v,
    filter = ui.ffilter || "";
  const list = stats.all.filter(
    (e) => !filter || (filter === "flag" ? e.warning : e.stance === filter),
  );
  return (
    <>
      {!!stats.all.length && (
        <div className="ev-segments">
          {[
            ["", "All"],
            ...Object.entries(stances),
            ...(stats.flagged ? [["flag", "Review"]] : []),
          ].map(([k, t]) => (
            <button
              key={k}
              aria-pressed={filter === k}
              className={k}
              onClick={() => setUI({ ffilter: k })}
            >
              {t}{" "}
              <b>
                {k === "flag"
                  ? stats.flagged
                  : stats.all.filter((e) => !k || e.stance === k).length}
              </b>
            </button>
          ))}
        </div>
      )}
      {list.map((e) => {
        const s = idx.spans.get(e.spanId),
          d = idx.docs.get(e.docId);
        const canJump =
          s?.docId === e.docId || d?.content.slice(e.start, e.end) === e.quote;
        const jump = canJump
          ? () => jumpFrom(v, f, s?.docId === e.docId ? s : e)
          : undefined;
        return (
          <article className="ev-row" key={e.spanId}>
            <div className="ev-rowhead">
              {style(e)}
              <button className="ev-source" disabled={!jump} onClick={jump}>
                {e.source}
                {jump && <ArrowUpRight />}
              </button>
              <span className="ev-code">
                <Dot c={idx.codes.get(e.codeId)} />
                {e.path}
              </span>
              <Ico
                Icon={Pencil}
                title="Review quotation"
                data-review={e.spanId}
                onClick={() =>
                  open({ kind: "review-evidence", fid: f.id, spanId: e.spanId })
                }
              />
            </div>
            <blockquote>{e.quote}</blockquote>
            {e.note && <p className="ev-note">{e.note}</p>}
            {e.warning && (
              <button
                className="ev-issue"
                onClick={() =>
                  open({ kind: "review-evidence", fid: f.id, spanId: e.spanId })
                }
              >
                <CircleAlert />
                {e.warning} · Review saved quotation <ChevronRight />
              </button>
            )}
          </article>
        );
      })}
      {!list.length && (
        <div className="ev-blank">
          <Quote />
          <h3>
            {filter
              ? "No quotations in this group"
              : "What would support or challenge this claim?"}
          </h3>
          <button
            className="btn"
            onClick={() => setUI({ ftab: "browse", fcandidates: {} })}
          >
            Browse coded passages <ArrowRight />
          </button>
        </div>
      )}
    </>
  );
}

function Detail({ v, f, idx }) {
  const { ui, open, setUI } = v,
    stats = inspect(f, idx);
  const tab = ui.ftab || "evidence";
  function go(ftab) {
    setUI({ ftab, ffilter: "", fcandidates: {} });
  }
  return (
    <div className="ev-detail" key={f.id}>
      <div className="ev-head">
        <div className="line wrap">
          <span className={"ev-status " + (stats.flagged ? "warn" : "")}>
            <i />
            {stats.flagged
              ? "Needs review"
              : f.state === "reviewed"
                ? "Reviewed"
                : "Draft"}
          </span>
          <div className="row wrap">
            <button
              className="btn"
              id="edit-claim"
              onClick={() => open({ kind: "finding", fid: f.id })}
            >
              <Pencil />
              Edit
            </button>
            <button
              className="btn"
              id="export-claim"
              disabled={!stats.all.length}
              onClick={() => open({ kind: "packet", fid: f.id })}
            >
              <FileDown />
              Export
            </button>
          </div>
        </div>
        <h1>{f.title}</h1>
        {f.body && <p>{f.body}</p>}
        <div className="ev-numbers">
          <span>
            <Quote />
            {stats.valid.length} current quotations
          </span>
          <span>
            <FileText />
            {stats.sources.length} of {v.p.docs.length} sources
          </span>
          {stats.flagged > 0 && (
            <button
              onClick={() => setUI({ ftab: "evidence", ffilter: "flag" })}
              className="ev-issue"
            >
              <CircleAlert />
              {stats.flagged} flagged
            </button>
          )}
        </div>
      </div>
      <div className="ev-tabs">
        {[
          ["evidence", "Evidence", BookMarked],
          ["browse", "Add evidence", Plus],
          ["check", "Check coverage", Scale],
        ].map(([k, t, Icon]) => (
          <button
            key={k}
            data-ftab={k}
            aria-pressed={tab === k}
            onClick={() => go(k)}
          >
            <Icon />
            {t}
          </button>
        ))}
      </div>
      {tab === "check" ? (
        <Exclusion v={v} f={f} stats={stats} />
      ) : tab === "browse" ? (
        <Browse v={v} f={f} idx={idx} />
      ) : (
        <Saved v={v} f={f} stats={stats} idx={idx} />
      )}
    </div>
  );
}
export default function Findings(v) {
  const { p, open, ui, setUI, commit, navigate } = v;
  const idx = useMemo(() => indexEvidence(p), [p]);
  const f = lookup(p, ui.findingId) || p.findings[0];
  const q = ui.fsearch?.trim().toLocaleLowerCase() || "";
  const visible = p.findings.filter(
    (a) =>
      !q ||
      [a.title, a.body, ...a.evidence.flatMap((x) => [x.quote, x.note])].some(
        (t) => t.toLocaleLowerCase().includes(q),
      ),
  );
  const example = !f && demoFinding(p, idx);
  const create = () => open({ kind: "finding" });
  return (
    <div id="view-findings" className="view">
      <div className="ev-shell">
        <div className="line wrap ev-title">
          <div>
            <h2>Findings</h2>
            <p className="muted">
              Connect each claim to its evidence and look for exceptions.
            </p>
          </div>
          <div className="row wrap">
            <button id="new-claim" className="btn primary" onClick={create}>
              <Plus />
              New finding
            </button>
          </div>
        </div>
        {!f ? (
          <div className="ev-intro">
            <section>
              <div className="ev-icon">
                <BookMarked />
              </div>
              <h1>Turn coded passages into a finding</h1>
              <p>
                Start with a claim you can challenge. Keep the exact words from
                each interview beside your interpretation.
              </p>
              <div className="row wrap">
                <button className="btn primary" onClick={create}>
                  Write a claim <ArrowRight />
                </button>
                <button
                  className="btn"
                  onClick={() =>
                    navigate("coding", { mode: "text", clip: true })
                  }
                >
                  Open excerpts
                </button>
              </div>
            </section>
            <section className="ev-preview">
              <div className="ev-status">
                <i />
                {example ? "Worked example" : "Review checklist"}
              </div>
              {example ? (
                <>
                  <h2>{example.title}</h2>
                  {[example.evidence[0], example.evidence[2]].map((e) => (
                    <div className="ev-sample" key={e.spanId}>
                      {style(e)}
                      <p>“{e.quote}”</p>
                      <span>{e.source}</span>
                    </div>
                  ))}
                  <button
                    className="ev-link"
                    id="example-claim"
                    onClick={() => {
                      commit(
                        (a) => a.findings.push(example),
                        "Example finding added",
                      );
                      setUI(initial(example.id));
                    }}
                  >
                    Add example to this study <ArrowRight />
                  </button>
                </>
              ) : (
                <>
                  <h2>How well does the claim hold up?</h2>
                  <p>1. Find accounts that support the claim.</p>
                  <p>2. Record a conflicting passage or exception.</p>
                  <p>3. Exclude one source and check what remains.</p>
                  <p>4. Export a review copy with your reasoning.</p>
                </>
              )}
            </section>
          </div>
        ) : (
          <div className="ev-layout">
            <aside className="ev-list">
              <div className="ev-listtop">
                <h3>All findings · {p.findings.length}</h3>
                <div className="ev-search">
                  <Search />
                  <input
                    type="search"
                    aria-label="Search findings"
                    placeholder="Search findings"
                    value={ui.fsearch || ""}
                    onChange={(e) => setUI({ fsearch: e.target.value })}
                  />
                </div>
              </div>
              <div className="ev-links">
                {visible.map((x) => (
                  <button
                    key={x.id}
                    data-finding={x.id}
                    aria-pressed={f === x}
                    onClick={() => setUI(initial(x.id))}
                  >
                    <b>{x.title}</b>
                    <span>
                      {x.evidence.length} saved ·{" "}
                      {x.evidence.some((e) => issue(e, idx))
                        ? "Needs review"
                        : x.state === "draft"
                          ? "Draft"
                          : "Reviewed"}
                    </span>
                  </button>
                ))}
                {!visible.length && (
                  <p className="muted">No matching findings</p>
                )}
              </div>
              <select
                aria-label="Selected finding"
                id="mobile-claim"
                value={f.id}
                onChange={(e) => setUI(initial(e.target.value))}
              >
                {p.findings.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.title}
                  </option>
                ))}
              </select>
            </aside>
            <Detail key={f.id} f={f} v={v} idx={idx} />
          </div>
        )}
      </div>
    </div>
  );
}
