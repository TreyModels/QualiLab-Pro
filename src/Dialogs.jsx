import Guide from "./Guide";
import { FindingModal } from "./Findings";
import { useState, useRef } from "react";
import {
  BookmarkPlus,
  Copy,
  Download,
  FileCode2,
  FileText,
  NotebookPen,
  Plus,
  Quote,
  Share2,
  Table2,
  Tags,
  Trash2,
  Pencil,
  ArrowUpRight,
} from "lucide-react";
import {
  Popup,
  Actions,
  Ico,
  Form,
  Options,
  Dot,
  Snippet,
  textLabel,
} from "./ui";
import {
  example,
  blank,
  removeCode,
  removeDoc,
  addSpans,
  uid,
  idMap,
  descendants,
  searchText,
  validate,
  requireData,
  matrix,
  pathOf,
} from "./model";
import {
  download,
  exportCSV,
  backup,
  share,
  quotes,
  codebook,
  qdc,
  parseFiles,
} from "./io";
function ProjectList({
  w,
  p,
  commit,
  close,
  addProject,
  switchProject,
  open,
  setUI,
}) {
  function take() {
    const { snapshots, ...rest } = p;
    const sn = {
      id: uid("snap"),
      time: new Date().toLocaleString(),
      label: "Checkpoint " + (snapshots.length + 1),
      data: JSON.stringify(rest),
      spanCount: p.spans.length,
    };
    commit((a) => a.snapshots.unshift(sn), "Snapshot saved", false);
  }
  function restore(sn) {
    const v = validate(JSON.parse(sn.data));
    commit((a) => {
      const { id, snapshots } = a;
      for (const k of Object.keys(a)) delete a[k];
      Object.assign(a, v, { id, snapshots });
    }, "Restored snapshot");
    setUI({
      mode: "text",
      docId: null,
      selection: null,
      inspect: null,
      codeId: null,
      focusRange: null,
      params: { scope: "all" },
      filter: null,
      clip: false,
      tap: false,
    });
    close();
  }
  return (
    <Popup
      id="modal-projects"
      title="Projects and snapshots"
      close={close}
      wide
    >
      <Form
        id="form-new-project"
        className="row"
        submit={({ name }) => {
          requireData(name.trim(), "Enter a project name");
          addProject(blank(name.trim()));
        }}
      >
        <input
          className="field"
          name="name"
          required
          id="new-project-name"
          placeholder="New project name"
        />
        <button className="btn primary">Create</button>
      </Form>
      <div className="cap">Your projects</div>
      {w.projects.map((x) => (
        <div
          className={"line project " + (p === x ? "current" : "")}
          key={x.id}
        >
          <button
            className="grow"
            data-switch-proj={x.id}
            onClick={() => (p === x ? close() : switchProject(x.id))}
          >
            <b>{x.name}</b> {p === x && <small>Active</small>}
            <p>
              {x.docs.length} sources · {x.codes.length} codes ·{" "}
              {x.spans.length} references
            </p>
          </button>
          {p === x && (
            <Ico
              title="Rename"
              Icon={Pencil}
              onClick={() => {
                const name = prompt("Project name", p.name)?.trim();
                if (name) commit((a) => (a.name = name), "Renamed project");
              }}
            />
          )}
          <Ico
            title="Duplicate"
            data-dup-proj={x.id}
            Icon={Copy}
            onClick={() => addProject(structuredClone(x))}
          />
          <Ico title="Backup" Icon={Download} onClick={() => backup(x)} />
          {w.projects.length > 1 && (
            <Ico
              title="Delete"
              data-del-proj={x.id}
              Icon={Trash2}
              onClick={() => {
                if (
                  confirm(
                    "Remove “" +
                      x.name +
                      "” and its snapshots from this browser? This cannot be undone.",
                  )
                ) {
                  const list = w.projects.filter((z) => z !== x);
                  switchProject(p === x ? list[0].id : p.id, list);
                }
              }}
            />
          )}
        </div>
      ))}
      <div className="line sectionhead">
        <h3>Snapshots · {p.name}</h3>
        <button className="btn" id="btn-create-snapshot" onClick={take}>
          <BookmarkPlus />
          Save snapshot
        </button>
      </div>
      {p.snapshots.length ? (
        p.snapshots.map((sn) => (
          <div className="line project" key={sn.id}>
            <div>
              <b>{sn.label}</b>
              <p>
                {sn.time} · {sn.spanCount} references
              </p>
            </div>
            <button
              className="btn"
              data-restore-snap={sn.id}
              onClick={() => restore(sn)}
            >
              Restore
            </button>
            <Ico
              title="Delete checkpoint"
              Icon={Trash2}
              onClick={() => {
                if (confirm("Delete this snapshot permanently?"))
                  commit(
                    (a) => {
                      a.snapshots = a.snapshots.filter((s) => s.id !== sn.id);
                    },
                    "Snapshot deleted",
                    false,
                  );
              }}
            />
          </div>
        ))
      ) : (
        <p>
          Save a checkpoint before making major changes. Snapshots stay in this
          project.
        </p>
      )}
      <div className="line footer">
        <button className="btn" onClick={() => open({ kind: "import" })}>
          Import backup
        </button>
        <button
          className="btn"
          id="btn-reset-demo"
          onClick={() => addProject(example())}
        >
          Create practice project
        </button>
      </div>
    </Popup>
  );
}
function Import({ open, close, p, commit, jump, addProject }) {
  const [data, set] = useState(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    request = useRef(0);
  function add(docs) {
    commit(
      (a) => a.docs.push(...docs),
      "Imported " + docs.length + (docs.length === 1 ? " source" : " sources"),
    );
    jump(docs[0].id);
  }
  async function read(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    if (!files.length) return;
    const n = ++request.current;
    warn("");
    wait(true);
    set(null);
    try {
      const out = await parseFiles(files);
      if (out.codes) {
        const ids = new Set(p.codes.map((x) => x.guid));
        requireData(out.codes.length, "Empty codebook.");
        requireData(
          !out.codes.some((x) => ids.has(x.guid)),
          "Some code IDs are already in use. Import into a fresh project.",
        );
      }
      if (request.current === n) set(out);
    } catch (e) {
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  const single = data?.docs?.length === 1 ? data.docs[0] : null;
  return (
    <Popup id="modal-import" title="Import sources" close={close} wide>
      <div className="drop">
        <label className="btn">
          <Plus />
          {busy ? "Reading…" : "Choose files"}
          <input
            hidden
            disabled={busy}
            id="import-file-input"
            type="file"
            accept=".txt,.md,.docx,.csv,.ris,.qdc,.json"
            multiple
            onChange={read}
          />
        </label>
        <p>
          TXT, Markdown, DOCX, CSV, RIS, QDC or a QualiLab JSON backup. Use
          title and content headers for CSV. Additional columns become
          attributes.
        </p>
      </div>
      {error && (
        <p role="alert" id="import-error" className="danger">
          {error}
        </p>
      )}
      {data?.project ? (
        <>
          <p>
            <b>{data.project.name}</b> · {data.project.docs.length} sources ·{" "}
            {data.project.codes.length} codes · {data.project.spans.length}{" "}
            references
          </p>
          <button
            id="confirm-import"
            className="btn primary"
            onClick={() => addProject(data.project)}
          >
            Open as a new project
          </button>
        </>
      ) : data?.codes ? (
        <>
          {data.warning && (
            <p className="danger">
              Only codes and their definitions will transfer. Code sets and
              coding restrictions will be omitted.
            </p>
          )}
          <p>
            Import {data.codes.length} codes into {p.name}?
          </p>
          <button
            className="btn primary"
            id="confirm-import"
            onClick={() => {
              commit((a) => a.codes.push(...data.codes), "Codebook imported");
              close();
            }}
          >
            Import codebook
          </button>
        </>
      ) : data?.docs && !single ? (
        <>
          <div className="scroll preview">
            {data.docs.map((x) => (
              <p key={x.id}>
                <b>{x.title}</b>
                <br />
                {x.content.slice(0, 110)}
              </p>
            ))}
          </div>
          <button
            id="confirm-import"
            className="btn primary"
            onClick={() => add(data.docs)}
          >
            Import {data.docs.length} sources
          </button>
        </>
      ) : (
        <Form
          id="form-import-source"
          key={single?.id || "blank"}
          submit={(r) => {
            requireData(
              r.title.trim() && r.content.trim(),
              "Enter a title and source text",
            );
            add([
              {
                id: uid("doc"),
                attrs: single?.attrs || {},
                ...r,
                content:
                  single && single.content.replace(/\r\n?/g, "\n") === r.content
                    ? single.content
                    : r.content,
              },
            ]);
          }}
        >
          <SourceFields d={single} prefix="import" />
          <Actions label="Add source" />
        </Form>
      )}
    </Popup>
  );
}
function SourceFields({ d, prefix, locked = false }) {
  return (
    <>
      <div className="two">
        {["title", "role", "mode", "tenure"].map((k) => (
          <label key={k}>
            {k === "title" ? "Source title" : k[0].toUpperCase() + k.slice(1)}
            <input
              className="field"
              name={k}
              id={prefix + "-" + k}
              required={k === "title"}
              defaultValue={d?.[k] || ""}
            />
          </label>
        ))}
      </div>
      <label>
        Transcript or notes
        <textarea
          required
          className="field"
          id={prefix + "-content"}
          name="content"
          defaultValue={d?.content || ""}
          rows="6"
          placeholder="Paste text here"
          readOnly={locked}
        />
      </label>
    </>
  );
}
function EditSource({ d, p, close, open, commit, setUI }) {
  const locked =
    p.spans.some((x) => x.docId === d.id) ||
    p.memos.some((x) => x.docId === d.id && x.start != null) ||
    Object.keys(p.coderB).some((k) => k.startsWith(d.id + "|"));
  return (
    <Popup wide title="Source details" close={close}>
      <Form
        id="edit-source"
        submit={(r) => {
          requireData(
            r.title.trim() && r.content.trim(),
            "Title and text are required",
          );
          if (locked || d.content.replace(/\r\n?/g, "\n") === r.content)
            delete r.content;
          commit(
            (a) =>
              Object.assign(
                a.docs.find((x) => x.id === d.id),
                r,
              ),
            "Source updated",
          );
          setUI({ selection: null, focusRange: null });
          close();
        }}
      >
        <SourceFields prefix="doc" d={d} locked={locked} />
        {locked && (
          <p>Text is locked to preserve coding, ratings and memo anchors.</p>
        )}
        <Actions
          label="Save changes"
          remove={() => {
            if (
              confirm(
                "Delete this source, its coded references and any quotations from it in Findings?",
              )
            ) {
              commit((a) => removeDoc(a, d.id), "Source removed");
              setUI({
                selection: null,
                inspect: null,
                docId: null,
                focusRange: null,
                params: { scope: "all" },
              });
              close();
            }
          }}
        >
          <button
            type="button"
            id="whole"
            className="btn"
            onClick={() =>
              open({
                kind: "choose",
                range: { docId: d.id, start: 0, end: d.content.length },
              })
            }
          >
            Code entire source
          </button>
        </Actions>
      </Form>
    </Popup>
  );
}
function EditCode({ p, modal, commit, setUI, close }) {
  const { c, range, name } = modal,
    [merge, set] = useState("");
  const excluded = c ? descendants(p.codes, c.id) : new Set();
  const eligible = p.codes.filter((k) => !excluded.has(k.id));
  function remove(target = null) {
    if (target) {
      let depth = 0,
        k = p.codes.find((t) => t.id === target);
      while (k) {
        depth++;
        k = p.codes.find((t) => t.id === k.parentId);
      }
      const childDepth = (id) =>
        p.codes
          .filter((k) => k.parentId === id)
          .reduce((m, k) => Math.max(m, 1 + childDepth(k.id)), 0);
      if (depth + childDepth(c.id) > 100)
        return alert("Use a shallower code hierarchy.");
    }
    if (
      !confirm(
        target
          ? "Merge references and child codes? Coder B ratings for these codes will be cleared."
          : "Remove this code and its direct references? Child codes will move up one level. Saved quotations in Findings will remain for review.",
      )
    )
      return;
    commit(
      (a) => removeCode(a, c.id, target),
      target ? "Merged codes" : "Code removed",
    );
    setUI({ codeId: target, inspect: null, selection: null, filter: null });
    close();
  }
  function submit(form) {
    form.name = form.name.trim();
    form.parentId = form.parentId || null;
    requireData(form.name, "Enter a code name");
    requireData(
      !p.codes.some(
        (k) =>
          k.id !== c?.id &&
          k.name.toLowerCase() === form.name.toLowerCase() &&
          (k.parentId || null) === form.parentId,
      ),
      "This branch already has that name.",
    );
    const id = c?.id || uid("c");
    const codes = idMap(p.codes);
    let depth = 1,
      node = codes.get(form.parentId);
    while (node) {
      depth++;
      node = codes.get(node.parentId);
    }
    const childDepth = (id) =>
      p.codes
        .filter((k) => k.parentId === id)
        .reduce((m, k) => Math.max(m, 1 + childDepth(k.id)), 0);
    requireData(
      depth + (c ? childDepth(id) : 0) <= 100,
      "Use a shallower hierarchy (100 levels maximum).",
    );
    commit(
      (a) => {
        if (c)
          Object.assign(
            a.codes.find((x) => x.id === c.id),
            form,
          );
        else a.codes.push({ ...form, id });
        if (range) addSpans(a, [{ ...range, codeId: id }]);
        for (const m of a.memos)
          if (m.codeId === id) m.linkLabel = "Code: " + form.name;
      },
      c
        ? "Code updated"
        : range
          ? "Created and applied " + form.name
          : "Code created",
    );
    setUI({
      selection: null,
      inspect: null,
      codeId: id,
      codeFilter: "",
      fold: {},
      filter: null,
      marks: true,
      memo: false,
    });
    close();
  }
  return (
    <Popup
      title={c ? "Edit code" : range ? "Create and apply code" : "New code"}
      close={close}
    >
      <Form id="code-form" submit={submit}>
        <label>
          Code name
          <input
            className="field"
            id="code-name"
            name="name"
            required
            defaultValue={c?.name || name || ""}
          />
        </label>
        <label>
          Parent code
          <select
            id="code-parent"
            name="parentId"
            className="field"
            defaultValue={c?.parentId || ""}
          >
            <option value="">None</option>
            <Options items={eligible} />
          </select>
        </label>
        <label>
          Highlight color{" "}
          <input
            type="color"
            name="color"
            id="code-color"
            defaultValue={c?.color || "#308c79"}
          />
        </label>
        <label>
          Definition
          <textarea
            name="desc"
            id="code-desc"
            className="field"
            defaultValue={c?.desc || ""}
            rows="3"
          />
        </label>
        <Actions
          label={
            c ? "Save changes" : range ? "Create and apply" : "Create code"
          }
          remove={c ? () => remove() : null}
        />
      </Form>
      {c && eligible.length > 0 && (
        <details>
          <summary>Merge into another code</summary>
          <div className="row">
            <select
              id="merge-target"
              className="field"
              value={merge}
              onChange={(e) => set(e.target.value)}
            >
              <option value="">Choose destination</option>
              <Options items={eligible} />
            </select>
            <button
              id="merge"
              className="btn"
              disabled={!merge}
              onClick={() => remove(merge)}
            >
              Merge
            </button>
          </div>
        </details>
      )}
    </Popup>
  );
}
function Memo({ p, modal, commit, setUI, close }) {
  const { m, range } = modal,
    source = range || m,
    passage =
      source?.start != null && p.docs.find((x) => x.id === source.docId);
  const [kind, link] = useState(
    passage
      ? "passage"
      : m?.codeId
        ? "code:" + m.codeId
        : m?.docId
          ? "doc:" + m.docId
          : "",
  );
  function submit({ title, body }) {
    requireData(title.trim() && body.trim(), "Enter a title and notes.");
    const r = {
      title,
      body,
      linkLabel: "Project",
      docId: null,
      codeId: null,
      start: null,
      end: null,
    };
    if (kind === "passage")
      Object.assign(r, {
        docId: passage.id,
        start: source.start,
        end: source.end,
      });
    if (kind.startsWith("doc:")) r.docId = kind.slice(4);
    if (kind.startsWith("code:")) r.codeId = kind.slice(5);
    r.linkLabel = textLabel(r, p);
    commit(
      (a) =>
        m
          ? Object.assign(
              a.memos.find((x) => x.id === m.id),
              r,
            )
          : a.memos.unshift({ ...r, id: uid("m") }),
      "Memo saved",
    );
    setUI({ memo: true, inspect: null, selection: null });
    close();
  }
  return (
    <Popup title={m ? "Edit memo" : "New memo"} close={close}>
      <Form id="memo" submit={submit}>
        <label>
          Title
          <input
            className="field"
            name="title"
            id="memo-title"
            required
            defaultValue={m?.title}
          />
        </label>
        <label>
          Link to
          <select
            className="field"
            id="memo-link"
            value={kind}
            onChange={(e) => link(e.target.value)}
          >
            <option value="">Project</option>
            {passage && (
              <option value="passage">Passage · {passage.title}</option>
            )}
            {p.docs.map((x) => (
              <option key={x.id} value={"doc:" + x.id}>
                Source · {x.title}
              </option>
            ))}
            {p.codes.map((x) => (
              <option key={x.id} value={"code:" + x.id}>
                Code · {x.name}
              </option>
            ))}
          </select>
        </label>
        {kind === "passage" && (
          <blockquote>
            {passage.content.slice(source.start, source.end)}
          </blockquote>
        )}
        <label>
          Notes
          <textarea
            className="field"
            name="body"
            id="memo-body"
            required
            rows="5"
            defaultValue={m?.body}
          />
        </label>
        <Actions
          label="Save memo"
          remove={
            m
              ? () => {
                  if (confirm("Delete memo?")) {
                    commit(
                      (a) => (a.memos = a.memos.filter((x) => x.id !== m.id)),
                      "Memo removed",
                    );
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
function Find({ p, jump, close, open, setUI, navigate, commit, modal }) {
  const [picked, pick] = useState(new Set()),
    [q, change] = useState(""),
    ds = idMap(p.docs),
    cs = idMap(p.codes);
  const choose = modal.kind === "choose",
    results = [];
  const match = (txt) => txt.toLowerCase().includes(q.trim().toLowerCase());
  if (!choose && q.trim())
    for (const f of p.findings)
      if (
        [f.title, f.body, ...f.evidence.flatMap((e) => [e.note, e.quote])].some(
          match,
        )
      )
        results.push([
          <BookmarkPlus />,
          "Finding · " + f.title,
          () =>
            navigate("findings", {
              findingId: f.id,
              ftab: "evidence",
              ffilter: "",
              fsearch: "",
              fromFinding: null,
            }),
        ]);
  if (!choose)
    for (const x of p.docs)
      if (match(x.title))
        results.push([<FileText />, x.title, () => jump(x.id)]);
  for (const x of p.codes)
    if (match(x.name + " " + x.desc))
      results.push([
        <Dot c={x} />,
        pathOf(x, cs),
        () => {
          if (choose) {
            const r = modal.range;
            requireData(r.docId, "Select text first");
            if (
              !p.spans.some(
                (s) =>
                  s.docId === r.docId &&
                  s.start === r.start &&
                  s.end === r.end &&
                  s.codeId === x.id,
              )
            )
              commit(
                (a) => addSpans(a, [{ ...r, codeId: x.id }]),
                "Applied " + x.name,
              );
            setUI({
              selection: null,
              inspect: null,
              codeId: x.id,
              filter: null,
              marks: true,
              memo: false,
            });
            close();
          } else
            navigate("coding", {
              codeId: x.id,
              pane: "codebook",
              memo: false,
              fold: {},
              codeFilter: "",
              right: false,
            });
        },
        x.id,
      ]);
  if (!choose) {
    for (const m of p.memos)
      if (match(m.title + " " + m.body))
        results.push([
          <NotebookPen />,
          m.title,
          () => open({ kind: "memo", m }),
        ]);
    for (const r of searchText(p.docs, q, false, false, 200)) {
      const d = ds.get(r.docId);
      results.push([
        <Quote />,
        <span>
          <b>{d.title}</b>
          <br />
          <Snippet d={d} s={r} />
        </span>,
        () => jump(d.id, r.start, r.end),
      ]);
    }
  }
  return (
    <Popup title={choose ? "Apply a code" : "Search project"} close={close}>
      <input
        type="search"
        id={choose ? "pick-query" : "query"}
        value={q}
        className="field"
        placeholder={
          choose
            ? "Search codes"
            : "Search sources, codes, passages, memos and findings"
        }
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            if (choose && picked.size)
              document.getElementById("apply-list").click();
            else results[0]?.[2]();
          }
        }}
      />
      <div id="results">
        {results.slice(0, 200).map(([i, t, go, id], n) =>
          choose ? (
            <label className="multicode" key={id}>
              <input
                type="checkbox"
                data-pick={id}
                checked={picked.has(id)}
                onChange={() => {
                  const next = new Set(picked);
                  if (!next.delete(id)) next.add(id);
                  pick(next);
                }}
              />
              {i} {t}
            </label>
          ) : (
            <button className="choice" data-result={n} key={n} onClick={go}>
              {i}
              {t}
            </button>
          ),
        )}
        {!results.length && <p>No results.</p>}
      </div>
      {results.length >= 200 && (
        <p>Showing the first 200 results. Narrow your search to see more.</p>
      )}
      {choose && (
        <div className="row">
          <button
            className="btn primary"
            id="apply-list"
            disabled={!picked.size}
            onClick={() => {
              const items = [...picked].map((codeId) => ({
                ...modal.range,
                codeId,
              }));
              const exists = new Set(
                p.spans
                  .filter(
                    (s) =>
                      s.docId === modal.range.docId &&
                      s.start === modal.range.start &&
                      s.end === modal.range.end,
                  )
                  .map((s) => s.codeId),
              );
              const fresh = items.filter((s) => !exists.has(s.codeId));
              if (fresh.length)
                commit(
                  (a) => addSpans(a, fresh),
                  "Applied " + fresh.length + " codes",
                );
              setUI({
                selection: null,
                inspect: null,
                codeId: items[0].codeId,
                marks: true,
                filter: null,
                memo: false,
              });
              close();
            }}
          >
            Apply {picked.size || ""}
          </button>
          <button
            className="btn"
            id="pick-new"
            onClick={() => open({ kind: "code", range: modal.range, name: q })}
          >
            <Plus />
            Create and apply code
          </button>
        </div>
      )}
    </Popup>
  );
}
export function Dialogs(v) {
  const {
    modal: { kind },
    close,
    p,
    ui,
    setUI,
    open,
    undo,
  } = v;
  if (kind === "import") return <Import {...v} />;
  if (kind === "doc") return <EditSource {...v} />;
  if (kind === "projects") return <ProjectList {...v} />;
  if (kind === "code") return <EditCode {...v} />;
  if (kind === "memo") return <Memo {...v} />;
  if (kind === "find" || kind === "choose") return <Find {...v} />;
  if (kind === "settings")
    return (
      <Popup title="Reading settings" close={close}>
        <label>
          Text size · {ui.font} px{" "}
          <input
            id="size"
            type="range"
            min="13"
            max="24"
            value={ui.font}
            onChange={(e) => setUI({ font: +e.target.value })}
          />
        </label>
        <label>
          Show codes
          <select
            id="filter"
            className="field"
            value={ui.filter || ""}
            onChange={(e) => setUI({ filter: e.target.value })}
          >
            <option value="">All codes</option>
            <Options items={p.codes} />
          </select>
        </label>
        {[
          ["marks", "Highlight coded text"],
          ["stripes", "Show margin markers"],
        ].map(([k, label]) => (
          <label key={k}>
            <input
              type="checkbox"
              id={k}
              checked={ui[k]}
              onChange={(e) => setUI({ [k]: e.target.checked })}
            />{" "}
            {label}
          </label>
        ))}
        <button className="btn primary" onClick={close}>
          Done
        </button>
      </Popup>
    );
  if (kind === "help") return <Guide {...v} />;
  if (["cite", "finding", "review-evidence", "packet"].includes(kind))
    return <FindingModal {...v} />;
  if (kind === "recovery")
    return (
      <Popup title="Protect unsaved work" close={close}>
        <p>
          <b>Projects stay in this browser.</b> Back up each project before
          switching devices or clearing storage. Original recordings must be
          reattached. Dictation may use a browser speech service.
        </p>
        <p>
          If another tab has saved a newer version, export your unsaved project,
          reload this tab and import your backup as a separate project. Compare
          both copies before deleting one.
        </p>
        <button className="btn primary" onClick={() => backup(p)}>
          Export current project
        </button>
      </Popup>
    );
  const opts =
    kind === "more"
      ? [
          [ArrowUpRight, "Undo", () => undo()],
          [ArrowUpRight, "Redo", () => undo(true)],
          ...[
            ["exports", "Export"],
            ["projects", "Projects"],
            ["help", "Guide"],
          ].map(([k, t]) => [ArrowUpRight, t, () => open({ kind: k })]),
        ]
      : [
          [Download, "Project backup · JSON", () => backup(p)],
          [
            Quote,
            "Coded passages · CSV",
            () => exportCSV("coded_passages", quotes(p)),
          ],
          [
            Table2,
            "Coding matrix · CSV",
            () =>
              exportCSV(
                "matrix",
                matrix(p, p.docs, ui.params.rows, ui.params.col).table,
              ),
          ],
          [
            Tags,
            "Codebook · Markdown",
            () => download("codebook.md", codebook(p)),
          ],
          [
            FileCode2,
            "Codebook · QDC",
            () => download("codebook.qdc", qdc(p), "application/xml"),
          ],
          [
            NotebookPen,
            "Memos · Markdown",
            () =>
              download(
                "memos.md",
                p.memos
                  .map(
                    (m) =>
                      "## " +
                      m.title +
                      "\n\n" +
                      textLabel(m, p) +
                      "\n\n" +
                      m.body,
                  )
                  .join("\n\n"),
              ),
          ],
          [
            FileText,
            "Activity log · CSV",
            () =>
              exportCSV("activity", [
                ["Time (UTC)", "Action"],
                ...p.log.map((a) => [new Date(a.time).toISOString(), a.action]),
              ]),
          ],
          [Share2, "Share backup", () => share(p)],
        ];
  return (
    <Popup
      title={kind === "more" ? "Workspace" : "Export project"}
      close={close}
    >
      {opts.map(([I, t, fn], i) => (
        <button
          className="choice"
          disabled={kind === "exports" && i === 4 && !p.codes.length}
          data-option={i}
          key={i}
          onClick={() => {
            close();
            fn();
          }}
        >
          <I />
          {t}
        </button>
      ))}
    </Popup>
  );
}
