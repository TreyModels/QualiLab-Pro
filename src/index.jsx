import React, { useState, useRef, useEffect, useCallback } from "react";
import { createRoot } from "react-dom/client";
import {
  Highlighter,
  WandSparkles,
  ListFilter,
  ChartNoAxesCombined,
  Table2,
  FolderOpen,
  Folder,
  ChevronDown,
  BookOpen,
  BookMarked,
  Search,
  CheckCheck,
  Plus,
  Download,
  Undo2,
  Redo2,
  Ellipsis,
  UsersRound,
} from "lucide-react";
import "./base.css";
import { start, save } from "./storage";
import { backup } from "./io";
import Studio from "./Studio";
import Visuals from "./Visuals";
import Groups from "./Groups";
import { Queries, AutoCode, Reports } from "./Analysis";
import Findings from "./Findings";
import "./shell.css";
import { Dialogs } from "./Dialogs";
import { Ico } from "./ui";
import { uid } from "./model";
const nav = [
  ["coding", "Studio", Highlighter],
  ["groups", "Cases", UsersRound],
  ["autocode", "Auto-code", WandSparkles],
  ["queries", "Queries", ListFilter],
  ["visuals", "Visuals", ChartNoAxesCombined],
  ["findings", "Findings", BookMarked],
  ["framework", "Reports", Table2],
];
const init = {
  tab: "coding",
  mode: "text",
  pane: "editor",
  visual: "map",
  query: "matrix",
  params: { term: "commute", scope: "all" },
  font: 16,
  marks: true,
  stripes: true,
};
function App({ workspace, status: initial }) {
  const [w, display] = useState(workspace),
    live = useRef(w),
    [status, setStatus] = useState(initial),
    [ui, update] = useState(init),
    [modal, open] = useState(null),
    [message, announce] = useState(""),
    timer = useRef();
  const setUI = useCallback((patch) => update((x) => ({ ...x, ...patch })), []);
  const toast = useCallback((msg) => {
    announce(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => announce(""), 3100);
  }, []);
  const p = w.projects.find((x) => x.id === w.activeProjectId);
  const d = p.docs.find((x) => x.id === ui.docId) || p.docs[0];
  const code =
    p.codes.find((x) => x.id === ui.codeId) || p.codes[1] || p.codes[0];
  const history = useRef({ undo: [], redo: [] });
  const persist = useCallback((next) => {
    live.current = next;
    display(next);
    save(next, setStatus);
  }, []);
  const close = () => open(null);
  const put = useCallback((next, msg, record = true) => {
    const w = live.current,
      old = w.projects.find((x) => x.id === w.activeProjectId);
    if (next.id !== old.id) return;
    if (record) {
      history.current.undo.push(old);
      history.current.undo = history.current.undo.slice(-40);
      history.current.redo = [];
    }
    next.updatedAt = Date.now();
    next.log = [
      { time: next.updatedAt, action: msg || "Project edited" },
      ...(old.log || []),
    ].slice(0, 500);
    for (const c of next.codes) if (!c.guid) c.guid = crypto.randomUUID();
    persist({ ...w, projects: w.projects.map((x) => (x === old ? next : x)) });
    update((u) => {
      const params = { ...u.params };
      for (const key of ["a", "b", "target"])
        if (params[key] && !next.codes.some((c) => c.id === params[key]))
          delete params[key];
      if (params.scope && params.scope !== "all") {
        const [k, id] = params.scope.split(":");
        if (
          !next[k === "doc" ? "docs" : k === "set" ? "sets" : "cases"].some(
            (item) => item.id === id,
          )
        )
          params.scope = "all";
      }
      return { ...u, params };
    });
    if (msg) toast(msg);
  }, []);
  const commit = useCallback(
    (fn, msg, record = true) => {
      const w = live.current;
      if (w.activeProjectId !== p.id) return;
      const previous = w.projects.find((x) => x.id === p.id);
      const next = structuredClone({ ...previous, snapshots: [], log: [] });
      next.snapshots = [...previous.snapshots];
      fn(next);
      put(next, msg, record);
    },
    [p.id],
  );
  function undo(redo = false) {
    const h = history.current,
      prev = (redo ? h.redo : h.undo).pop();
    if (!prev) return;
    (redo ? h.undo : h.redo).push(p);
    put(
      { ...prev, snapshots: p.snapshots },
      redo ? "Redid change" : "Undid change",
      false,
    );
    setUI({ selection: null, inspect: null, focusRange: null, filter: null });
    close();
  }
  function switchProject(id, projects = w.projects) {
    history.current = { undo: [], redo: [] };
    update(init);
    close();
    persist({ ...w, projects, activeProjectId: id });
  }
  function addProject(project) {
    const copy = { ...project, id: uid("proj") };
    const names = new Set(w.projects.map((x) => x.name));
    for (let i = 2; names.has(copy.name); i++)
      copy.name = project.name + " (" + i + ")";
    switchProject(copy.id, [...w.projects, copy]);
  }
  function navigate(tab, more = {}) {
    setUI({
      tab,
      pane: "editor",
      focus: false,
      selection: null,
      inspect: null,
      focusRange: null,
      ...more,
    });
    close();
  }
  function jump(id, start, end) {
    navigate("coding", {
      mode: "text",
      docId: id,
      clip: false,
      tap: false,
      filter: null,
      marks: true,
      docTerm: "",
      finding: false,
      focusRange: start != null ? { start, end: end ?? start + 1 } : null,
      go: Date.now(),
      sourceFilter: "",
    });
  }
  function search(term, whole = true, sensitive = false) {
    navigate("queries", {
      query: "kwic",
      params: { term, whole, sensitive, scope: "all" },
    });
  }
  const view = {
    p,
    d,
    ui,
    setUI,
    code,
    commit,
    toast,
    jump,
    navigate,
    search,
    open,
    close,
    addProject,
    switchProject,
    w,
    undo,
    mode: ui.mode,
    codeId: code?.id,
    selectCode: (id) => setUI({ codeId: id }),
  };
  useEffect(() => {
    function keys(e) {
      if (document.querySelector("dialog[open]")) return;
      const k = e.key.toLowerCase(),
        ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && k === "k") {
        e.preventDefault();
        open({ kind: "find" });
        return;
      }
      if (
        /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
        e.target.isContentEditable
      )
        return;
      if (ctrl && k === "z") {
        e.preventDefault();
        undo(e.shiftKey);
        return;
      }
      if (!ctrl && !e.altKey && k === "?") {
        e.preventDefault();
        open({ kind: "help" });
        return;
      }
      if (ctrl || e.altKey || ui.tab !== "coding") return;
      if (k === "n") open({ kind: "code", range: ui.selection });
      if (k === "f" && ui.mode === "text")
        setUI({ focus: !ui.focus, pane: "editor" });
      if (k === "escape") {
        getSelection()?.removeAllRanges();
        setUI({
          focus: false,
          selection: null,
          inspect: null,
          tap: false,
          finding: false,
          docTerm: "",
          focusRange: null,
        });
      }
    }
    document.addEventListener("keydown", keys);
    return () => document.removeEventListener("keydown", keys);
  });
  const bad = /Unsaved|export|error|conflict/i.test(status);
  const Page = {
    coding: Studio,
    queries: Queries,
    groups: Groups,
    framework: Reports,
    findings: Findings,
    visuals: Visuals,
    autocode: AutoCode,
  }[ui.tab];
  return (
    <div
      id="app"
      className={[
        ui.focus ? "focused" : "",
        ui.left ? "hide-left" : "",
        ui.right ? "hide-right" : "",
      ].join(" ")}
    >
      <nav id="rail" aria-label="Workspace">
        <div className="mark">
          <svg viewBox="0 0 40 40" aria-label="QualiLab">
            <path d="M4 13 20 4 36 13 20 22Z" fill="#bff5d4" />
            <path d="m4 20 5-2.8L20 23.5 31 17.2 36 20 20 29Z" fill="#73dfbb" />
            <path d="m4 27 5-2.8L20 30.5 31 24.2 36 27 20 36Z" fill="#39b799" />
          </svg>
        </div>
        {nav.map(([t, label, Icon]) => (
          <button
            data-tab={t}
            key={t}
            aria-current={ui.tab === t ? "page" : undefined}
            className={ui.tab === t ? "active" : ""}
            onClick={() => navigate(t, { fromFinding: null })}
          >
            <Icon />
            {label}
          </button>
        ))}
        <div className="grow" />
        <button id="projects" onClick={() => open({ kind: "projects" })}>
          <FolderOpen />
          Projects
        </button>
        <button id="help" onClick={() => open({ kind: "help" })}>
          <BookOpen />
          Guide
        </button>
      </nav>
      <header id="top">
        <div className="wordmark">
          QualiLab<span>PRO</span>
        </div>
        <div className="divider" />
        <button
          id="btn-open-projects"
          title="Projects and snapshots"
          onClick={() => open({ kind: "projects" })}
        >
          <Folder />
          <span id="active-project-name">{p.name}</span>
          <ChevronDown />
        </button>
        <button
          id="status"
          onClick={() => open({ kind: bad ? "recovery" : "projects" })}
          className={bad ? "bad" : ""}
          aria-live="polite"
        >
          <CheckCheck />
          {status}
        </button>
        <div className="grow" />
        <button
          id="guide-top"
          aria-label="Open guide"
          title="Open guide (?)"
          onClick={() => open({ kind: "help" })}
        >
          <BookOpen />
          <span>Guide</span>
        </button>
        <button
          id="find"
          title="Search project"
          onClick={() => open({ kind: "find" })}
        >
          <Search />
          <span>Search</span>
          <kbd>{/Mac/.test(navigator.platform) ? "⌘" : "Ctrl"} K</kbd>
        </button>
        <div className="actions">
          <Ico
            id="btn-undo"
            title="Undo"
            Icon={Undo2}
            disabled={!history.current.undo.length}
            onClick={() => undo()}
          />
          <Ico
            id="btn-redo"
            title="Redo"
            Icon={Redo2}
            disabled={!history.current.redo.length}
            onClick={() => undo(true)}
          />
        </div>
        <div className="divider" />
        <button
          className="btn"
          id="exports"
          onClick={() => open({ kind: "exports" })}
        >
          <Download />
          <span>Export</span>
        </button>
        <button
          id="btn-open-import"
          className="btn primary"
          title="Import sources"
          onClick={() => open({ kind: "import" })}
        >
          <Plus />
          <span>Import</span>
        </button>
        <Ico
          id="mobile-more"
          title="More actions"
          Icon={Ellipsis}
          onClick={() => open({ kind: "more" })}
        />
      </header>
      <main>
        <Boundary key={p.id + ui.tab} p={p}>
          <Page {...view} />
        </Boundary>
      </main>
      {modal && <Dialogs {...view} modal={modal} key={modal.kind} />}
      {message && (
        <div className="toast" role="status">
          {message}
        </div>
      )}
    </div>
  );
}
class Boundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    return this.state.error ? (
      <div className="pad">
        <h2>This view couldn’t be displayed</h2>
        <p>{this.state.error.message}</p>
        <button className="btn" onClick={() => backup(this.props.p)}>
          Export current project
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
start().then((data) =>
  createRoot(document.getElementById("root")).render(<App {...data} />),
);
