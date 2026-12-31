import { fieldGuide } from "./manual.js";
import React, { useState, useRef, useLayoutEffect } from "react";
import {
  BookOpen,
  Search,
  X,
  Check,
  ChevronRight,
  ArrowUpRight,
  FileDown,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { example } from "./model";
import { backup, download } from "./io";
import "./guide.css";
import { chapters } from "./guideContent";

const phrase = "finish complex architecture specs before 11 a.m.";
function Exercise({ v, topic }) {
  const { p, ui, setUI, w, open, addProject, navigate, switchProject } = v;
  const practice = p.guidePractice === "remote1";
  const other = w.projects.find((x) => x.guidePractice === "remote1");
  const maya = p.docs.find((d) => d.id === "doc_1");
  const start = maya?.content.indexOf(phrase) ?? -1;
  const range = { docId: "doc_1", start, end: start + phrase.length };
  const support = p.spans.find((s) => s.id === "s2" && s.docId === "doc_1");
  const challenge = p.spans.find((s) => s.id === "s19" && s.docId === "doc_4");
  const claims = (p.findings || []).filter((f) =>
    f.evidence?.some((e) => e.spanId === "s2" && e.stance === "support"),
  );
  const ready =
    practice &&
    start !== -1 &&
    support &&
    challenge &&
    ["c_commute", "c_async"].every((id) => p.codes.some((c) => c.id === id));
  const done = [
    !!ready,
    !!ready &&
      p.spans.some(
        (s) =>
          s.docId === range.docId && s.start === start && s.end === range.end,
      ),
    !!ready &&
      p.queries.some(
        (q) =>
          q.type === "boolean" &&
          q.params.a === "c_commute" &&
          q.params.b === "c_async" &&
          q.params.op === "AND" &&
          q.params.scope === "all",
      ),
    !!ready && claims.length > 0,
    !!ready &&
      claims.some((f) =>
        f.evidence?.some((e) => e.spanId === "s19" && e.stance === "challenge"),
      ),
    !!ready && ui.guideExport === p.updatedAt,
  ];
  const n = done.filter(Boolean).length;
  const [manual, choose] = useState(null);
  const step = manual ?? (n === 6 ? 5 : done.indexOf(false));
  const show = (s, selection = false) => {
    const { docId, start, end } = s;
    navigate("coding", {
      mode: "text",
      docId,
      clip: false,
      tap: false,
      filter: null,
      marks: true,
      docTerm: "",
      finding: false,
      sourceFilter: "",
      memo: false,
      codeFilter: "",
      left: false,
      right: false,
      go: Date.now(),
      focusRange: { start, end },
      selection: selection ? { docId, start, end } : null,
      inspect: selection ? null : [s.id],
    });
  };
  function create() {
    const sample = example();
    sample.name = "Practice · Remote work";
    sample.guidePractice = "remote1";
    addProject(sample);
    choose(null);
    open({ kind: "help" });
  }
  const tasks = [
    [
      "Set up a practice project",
      ready
        ? "Your practice project is ready. Work through the steps in any order. The checkmarks reflect changes you make in this study."
        : practice
          ? "A passage or code used in the exercise has changed. Create a fresh copy to follow the steps again. Your current project will stay in Projects."
          : "Create a separate project with four fictional interviews. Your current study stays in Projects. Switching projects clears undo history.",
      null,
      ready
        ? "Continue"
        : other && !practice
          ? "Resume practice"
          : "Create practice project",
      () => {
        if (ready) choose(1);
        else if (other && !practice) {
          switchProject(other.id);
          open({ kind: "help" });
        } else create();
      },
    ],
    [
      "Code Maya’s words",
      "Open the selected phrase below. Choose In vivo and then Create and apply. The new code uses Maya’s own wording. Reopen Guide to continue.",
      phrase,
      "Select Maya’s words",
      () => show(range, true),
    ],
    [
      "Check for a trade-off",
      "The query opens with Commute Savings AND Async Delays. Which interviews contain both? Choose Save query and name it “Time gained and lost”. Return to Guide.",
      "Look for Maya, David and Samira. A match means both topics occur in one interview, even if they appear in different passages.",
      "Run comparison",
      () =>
        navigate("queries", {
          query: "boolean",
          params: { scope: "all", a: "c_commute", b: "c_async", op: "AND" },
        }),
    ],
    [
      "Propose a finding",
      "Open Maya’s comment about her commute. Choose Add to finding (bookmark plus), start a new finding, enter the claim below and select Supports. Explain the time she regained, then choose Save & view.",
      "Working remotely saves time.",
      "Open supporting quote",
      () => show(support),
    ],
    [
      "Look for a counterexample",
      "Open Samira’s account of delay. Choose Add to finding and select the same finding. Mark it Challenges, explain the delay and save. Consider how you would narrow the original claim.",
      "A shorter commute can free up time, yet waiting for help can cost some of it back.",
      "Open contrasting quote",
      () => show(challenge),
    ],
    [
      "Keep a portable copy",
      "Download this practice project as JSON. Check your downloads folder. In a real study, keep the backup in protected storage separate from the browser.",
      "Try restoring it with Import. Opening a JSON backup creates a separate project.",
      "Download practice JSON",
      () => {
        backup(p);
        setUI({ guideExport: p.updatedAt });
        choose(null);
      },
    ],
  ];
  const current = tasks[step];
  const activeTask = useRef(null);
  useLayoutEffect(() => {
    if (step === 0) return;
    const id = requestAnimationFrame(() =>
      activeTask.current?.scrollIntoView({ block: "nearest" }),
    );
    return () => cancelAnimationFrame(id);
  }, [step]);
  return (
    <div id="guide-lab">
      <div className="gd-progress">
        <span>Practice project</span>
        <span role="status">{n} of 6 complete</span>
      </div>
      <div className="gd-track" aria-hidden="true">
        {done.map((d, i) => (
          <span key={i} className={d ? "gd-done" : ""} />
        ))}
      </div>
      <ol className="gd-steps">
        {(ready ? tasks : tasks.slice(0, 1)).map(([label], i) => (
          <li key={label} ref={i === step ? activeTask : null}>
            <button
              className="gd-step"
              data-lesson={i + 1}
              disabled={!ready && i !== 0}
              aria-current={step === i ? "step" : undefined}
              aria-expanded={step === i}
              onClick={() => choose(i)}
            >
              <span className={done[i] ? "gd-number gd-done" : "gd-number"}>
                {done[i] ? <Check aria-label="Completed" /> : i + 1}
              </span>
              {label}
              <ChevronRight className="gd-chevron" />
            </button>
            {step === i && (
              <div className="gd-task">
                <p>{current[1]}</p>
                {current[2] && <blockquote>{current[2]}</blockquote>}
                <div className="gd-actions">
                  <button
                    className="btn primary"
                    id="guide-task"
                    onClick={current[4]}
                  >
                    {current[3]}
                    {step === 5 ? <FileDown /> : <ArrowRight />}
                  </button>
                  {step === 0 && other && !practice && (
                    <button className="btn" onClick={create}>
                      New practice copy
                    </button>
                  )}
                  {step === 0 && !practice && (
                    <button className="btn" onClick={() => topic("new")}>
                      Use my own data
                    </button>
                  )}
                  {step === 0 && practice && ready && (
                    <button className="btn" onClick={create}>
                      Start a fresh copy
                    </button>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
      {n === 6 && (
        <div className="gd-finish" role="status">
          <CheckCircle2 />
          Exercise complete.{" "}
          <button onClick={() => topic("new")}>
            Start your study <ArrowRight />
          </button>
        </div>
      )}
    </div>
  );
}

const pages = Object.fromEntries(chapters.map((c) => [c[0], c]));
const context = (ui) => {
  if (ui.tab === "queries")
    return (
      {
        matrix: "reports",
        irr: "agreement",
        kwic: "search",
        frequency: "search",
      }[ui.query] || "patterns"
    );
  if (ui.tab === "coding")
    return ui.mode !== "text"
      ? "media"
      : ui.pane === "codebook" || ui.memo
        ? "book"
        : "coding";
  return (
    {
      groups: "groups",
      framework: "reports",
      findings: "findings",
      visuals: "visuals",
      autocode: "search",
    }[ui.tab] || "new"
  );
};
const corpus = chapters.map(
  ([key, label, icon, title, lead, sections, actions]) =>
    [
      key,
      label,
      title,
      lead,
      ...sections.flat(),
      ...actions.flat(),
      key === "practice"
        ? "tutorial walkthrough demo sample exercise learn beginner remote work interview start"
        : "",
      key === "agreement" ? "kappa alpha κ α" : "",
      key === "backup" ? "lost reset autosave privacy" : "",
      key === "coding" ? "uncode spread trim reference adjust coverage" : "",
      key === "keys" ? "shortcuts hotkeys" : "",
    ]
      .join(" ")
      .toLowerCase(),
);

export default function Guide(v) {
  const { close, ui, setUI, navigate, open } = v;
  const [search, change] = useState("");
  const dialog = useRef(null),
    area = useRef(null),
    field = useRef(null);
  const here = context(ui);
  const selected = Object.hasOwn(pages, ui.guideTopic)
    ? ui.guideTopic
    : "practice";
  const [key, label, Icon, title, lead, sections, actions] = pages[selected];
  const terms = search.trim().toLowerCase().split(/\s+/);
  const matches = chapters.filter((_, i) =>
    terms.every((term) => corpus[i].includes(term)),
  );
  const filtering = !!search.trim();
  const topic = (k) => {
    setUI({ guideTopic: k });
    change("");
    requestAnimationFrame(() => area.current?.focus({ preventScroll: true }));
  };
  useLayoutEffect(() => {
    const el = dialog.current;
    const small = matchMedia("(max-width:740px), (pointer:coarse)").matches;
    if (small) el.querySelector(".gd-close")?.setAttribute("autofocus", "");
    el.showModal();
    return () => el.close();
  }, []);
  useLayoutEffect(() => {
    if (area.current) area.current.scrollTop = 0;
  }, [selected, filtering]);
  function action(k) {
    if (["projects", "import", "exports", "find", "code"].includes(k))
      return open({ kind: k });
    if (k === "csv")
      return download(
        "QualiLab-interviews.csv",
        'title,content,role,mode,tenure,site\r\n"Interview 01","I save time, but I miss the office.",Designer,Hybrid,Senior,North\r\n"Interview 02","I work best in the morning.",Analyst,Remote,Junior,South\r\n',
        "text/csv;charset=utf-8",
      );
    if (["studio", "codebook", "memos", "media", "image"].includes(k))
      return navigate("coding", {
        mode: ["media", "image"].includes(k) ? k : "text",
        pane: ["memos", "codebook"].includes(k) ? "codebook" : "editor",
        left: false,
        right: false,
        clip: false,
        memo: k === "memos",
        filter: null,
        codeFilter: "",
        tap: false,
      });
    if (["matrix", "boolean", "irr", "kwic", "intersections"].includes(k))
      return navigate("queries", { query: k });
    if (["map", "compare", "cluster"].includes(k))
      return navigate("visuals", { visual: k });
    navigate(k);
  }
  return (
    <dialog
      aria-label="QualiLab guide"
      id="guide"
      ref={dialog}
      className="modal"
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      onCancel={close}
    >
      <div className="gd-frame">
        <header className="gd-head">
          <h2>
            <BookOpen />
            Guide
          </h2>
          <label className="gd-search">
            <Search />
            <input
              ref={field}
              id="guide-search"
              aria-label="Search the guide"
              placeholder="Search topics, tools or shortcuts"
              type="search"
              value={search}
              onChange={(e) => change(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filtering && matches.length) {
                  e.preventDefault();
                  topic(matches[0][0]);
                }
              }}
            />
          </label>
          <button className="gd-close" aria-label="Close guide" onClick={close}>
            <X />
          </button>
        </header>
        <div className="gd-body">
          <div className="gd-index">
            <label className="gd-smalllabel">
              Topic
              <select
                id="guide-mobile"
                value={selected}
                onChange={(e) => topic(e.target.value)}
              >
                {chapters.map(([k, t]) => (
                  <option key={k} value={k}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <nav aria-label="Guide topics">
              {chapters.map(([k, t, I]) => (
                <button
                  key={k}
                  data-guide={k}
                  aria-current={
                    selected === k && !filtering ? "page" : undefined
                  }
                  onClick={() => topic(k)}
                >
                  <I />
                  {t}
                </button>
              ))}
            </nav>
          </div>
          <section
            className="gd-page"
            tabIndex="-1"
            ref={area}
            aria-label={filtering ? "Guide search results" : label}
          >
            {filtering ? (
              <>
                <div className="gd-brow" role="status">
                  {matches.length} matching{" "}
                  {matches.length === 1 ? "topic" : "topics"}
                </div>
                {matches.length ? (
                  matches.map(([k, t, I, title, lead, sections]) => {
                    const full = [lead, ...sections.map((s) => s.join(" · "))];
                    const excerpt =
                      full.find((t) =>
                        terms.every((term) => t.toLowerCase().includes(term)),
                      ) ||
                      full.find((t) =>
                        terms.some((term) => t.toLowerCase().includes(term)),
                      ) ||
                      lead;
                    return (
                      <button
                        className="gd-result"
                        key={k}
                        data-guide-result={k}
                        onClick={() => topic(k)}
                      >
                        <I />
                        <span>
                          <b>{t}</b>
                          <span>{excerpt}</span>
                        </span>
                        <ChevronRight />
                      </button>
                    );
                  })
                ) : (
                  <>
                    <h3>No matching topics</h3>
                    <p>
                      Try a short term like “memo”, “backup” or “agreement”.
                    </p>
                    <button
                      className="btn"
                      onClick={() => {
                        change("");
                        field.current?.focus();
                      }}
                    >
                      Clear search
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <div className="gd-brow">
                  <Icon />
                  {key === "practice" ? "Guided exercise · 5 min" : label}
                </div>
                <h3>{title}</h3>
                <p className="gd-lead">{lead}</p>
                {key === "practice" ? (
                  <Exercise v={v} topic={topic} />
                ) : (
                  <>
                    <div className="gd-actions">
                      {actions.map(([name, k], i) => (
                        <button
                          key={k}
                          className={i === 0 ? "btn primary" : "btn"}
                          data-guide-action={k}
                          onClick={() => action(k)}
                        >
                          {name}
                          {k === "csv" ? <FileDown /> : <ArrowUpRight />}
                        </button>
                      ))}
                    </div>
                    <dl className={key === "keys" ? "gd-keys" : "gd-list"}>
                      {sections.map(([name, body], i) => (
                        <div key={name}>
                          <dt>
                            {key === "keys" ? (
                              <kbd>{name}</kbd>
                            ) : (
                              <>
                                <span>{i + 1}</span>
                                {name}
                              </>
                            )}
                          </dt>
                          <dd>{body}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
              </>
            )}
          </section>
        </div>
        <footer className="gd-footer">
          <button onClick={() => topic(here)} id="guide-here">
            This screen · {pages[here][1]} <ChevronRight />
          </button>
          <button
            id="download-guide"
            title="Download printable guide"
            onClick={() =>
              download(
                "QualiLab-Guide.html",
                fieldGuide(),
                "text/html;charset=utf-8",
              )
            }
          >
            <FileDown /> Download guide
          </button>
          <span>
            <kbd>?</kbd> Reopen Guide
          </span>
        </footer>
      </div>
    </dialog>
  );
}
