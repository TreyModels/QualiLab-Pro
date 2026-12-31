import React, { useMemo, useState } from "react";
import {
  UsersRound,
  FolderOpen,
  FileText,
  Plus,
  Download,
  Pencil,
  X,
  ArrowUpRight,
  ArrowDownAZ,
  ArrowUpZA,
  ListPlus,
  CheckCheck,
} from "lucide-react";
import { uid, requireData, idMap } from "./model";
import { exportCSV } from "./io";
import { Ico, Popup, Form, Actions, Filter } from "./ui";
import "./groups.css";

const types = {
  cases: {
    title: "Cases",
    name: "case",
    icon: UsersRound,
    description:
      "Link all sources for a person, site or organization. A source can belong to several cases.",
  },
  sets: {
    title: "Source sets",
    name: "set",
    icon: FolderOpen,
    description:
      "Group documents into collections for queries. Editing a collection leaves its sources intact.",
  },
  docs: {
    title: "Source attributes",
    name: "source",
    icon: FileText,
    description:
      "Record source details and custom attributes to use in comparison matrices.",
  },
};
const standard = ["role", "mode", "tenure"];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const byName = (a, b) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
const name = (r) => r.title ?? r.name;
const contains = (text, query) =>
  String(text || "")
    .toLowerCase()
    .includes(query.toLowerCase().trim());
const attrKeys = (entries) =>
  [...new Set(entries.flatMap((o) => Object.keys(o.attrs || {})))].sort(byName);
const attrValue = (r, key) =>
  key.startsWith("attr:") ? (r.attrs?.[key.slice(5)] ?? "") : (r[key] ?? "");
function CustomFields({ fields, setFields }) {
  const update = (idx, n, value) =>
    setFields(
      fields.map((item, i) =>
        i === idx ? item.map((v, j) => (j === n ? value : v)) : item,
      ),
    );
  return (
    <fieldset className="gp-fields">
      <legend>Custom attributes</legend>
      {fields.map(([key, value], i) => (
        <div className="gp-attr" key={i}>
          <input
            type="text"
            className="field"
            aria-label={"Attribute name " + (i + 1)}
            value={key}
            placeholder="e.g. Site"
            required
            onChange={(e) => update(i, 0, e.target.value)}
          />
          <input
            type="text"
            className="field"
            aria-label={"Attribute value " + (i + 1)}
            value={value}
            placeholder="Value"
            onChange={(e) => update(i, 1, e.target.value)}
          />
          <Ico
            Icon={X}
            title={"Remove attribute " + (i + 1)}
            onClick={() => setFields(fields.filter((_, idx) => i !== idx))}
          />
        </div>
      ))}
      <button
        type="button"
        className="btn"
        id="gp-add-attr"
        onClick={() => setFields([...fields, ["", ""]])}
      >
        <Plus />
        Add attribute
      </button>
    </fieldset>
  );
}
function Membership({ docs, selection, setSelection }) {
  const [term, change] = useState("");
  const shown = docs.filter((d) =>
    contains(
      [d.title, d.role, d.mode, d.tenure, ...Object.values(d.attrs || {})].join(
        " ",
      ),
      term,
    ),
  );
  const all = shown.length > 0 && shown.every((d) => selection.has(d.id));
  const toggle = (list, add) => {
    const next = new Set(selection);
    for (const d of list) add ? next.add(d.id) : next.delete(d.id);
    setSelection(next);
  };
  return (
    <fieldset className="gp-fields">
      <legend>Linked sources ({selection.size})</legend>
      <div className="gp-match">
        <Filter value={term} change={change} label="Find source or attribute" />
        <button
          className="btn"
          type="button"
          disabled={!shown.length}
          onClick={() => toggle(shown, !all)}
        >
          <CheckCheck />
          {all ? "Clear" : "Select"} {shown.length}
        </button>
      </div>
      <div className="gp-pick">
        {shown.map((d) => (
          <label key={d.id}>
            <input
              type="checkbox"
              data-member={d.id}
              checked={selection.has(d.id)}
              onChange={(e) => toggle([d], e.target.checked)}
            />
            <span>{d.title}</span>
          </label>
        ))}
        {!shown.length && (
          <p className="muted">
            {docs.length
              ? "No matching sources."
              : "Import a source to link it here."}
          </p>
        )}
      </div>
    </fieldset>
  );
}
function Editor({ item, kind, p, commit, close }) {
  const src = kind === "docs",
    label = types[kind].name,
    creating = !item.id;
  const [fields, setFields] = useState(() => Object.entries(item.attrs || {}));
  const [selection, setSelection] = useState(() => new Set(item.docIds || []));
  const scope = label + ":" + item.id;
  function save(form) {
    const seen = new Set();
    const attrs = Object.fromEntries(
      fields.map(([k, v]) => {
        const key = k.trim(),
          lower = key.toLowerCase();
        requireData(
          key && !(key in Object.prototype),
          "Enter a valid attribute name.",
        );
        requireData(!seen.has(lower), "Use each attribute name only once.");
        seen.add(lower);
        return [key, v];
      }),
    );
    const next = { ...item, attrs };
    if (src) for (const key of standard) next[key] = form[key].trim();
    else {
      next.name = form.name.trim();
      requireData(next.name, "Enter a name.");
      requireData(
        !p[kind].some(
          (g) =>
            g.id !== next.id &&
            g.name.toLowerCase() === next.name.toLowerCase(),
        ),
        "This name is already in use.",
      );
      next.docIds = [...selection];
    }
    if (creating) next.id = uid(label);
    commit(
      (d) => {
        const i = d[kind].findIndex((x) => x.id === next.id);
        if (i < 0) d[kind].push(next);
        else d[kind][i] = next;
      },
      src
        ? "Updated source attributes"
        : (creating ? "Created " : "Updated ") + label + " · " + next.name,
    );
    close();
  }
  function remove() {
    const summaries = Object.keys(p.summaries).filter((k) =>
      k.startsWith(item.id + "|"),
    );
    const queries = p.queries.filter((q) => q.params.scope === scope);
    const detail =
      summaries.length || queries.length
        ? " This also removes " +
          summaries.length +
          " summaries and " +
          queries.length +
          " saved queries."
        : "";
    if (
      !confirm(
        "Delete " +
          item.name +
          "?" +
          detail +
          " Source documents and their codes will be kept.",
      )
    )
      return;
    commit(
      (d) => {
        d[kind] = d[kind].filter((g) => g.id !== item.id);
        d.queries = d.queries.filter((q) => q.params.scope !== scope);
        for (const k of summaries) delete d.summaries[k];
      },
      "Deleted " + label + " · " + item.name,
    );
    close();
  }
  return (
    <Popup
      id="gp-editor"
      wide
      title={
        src ? "Edit source attributes" : (creating ? "New " : "Edit ") + label
      }
      close={close}
    >
      <Form className="gp-form" submit={save}>
        {src ? (
          <>
            <h3>{item.title}</h3>
            <div className="gp-standard">
              {standard.map((key) => (
                <label key={key}>
                  {cap(key)}
                  <input
                    type="text"
                    className="field"
                    name={key}
                    defaultValue={item[key] || ""}
                  />
                </label>
              ))}
            </div>
          </>
        ) : (
          <label>
            {cap(label)} name
            <input
              className="field"
              name="name"
              id="gp-name"
              defaultValue={item.name || ""}
              required
            />
          </label>
        )}
        <CustomFields fields={fields} setFields={setFields} />
        {!src && (
          <Membership
            docs={p.docs}
            selection={selection}
            setSelection={setSelection}
          />
        )}
        <Actions
          label={creating ? "Create " + label : "Save changes"}
          remove={!src && !creating ? remove : null}
        />
      </Form>
    </Popup>
  );
}
function SeedCases({ p, commit, close }) {
  const [selection, setSelection] = useState(
    () =>
      new Set(
        p.docs
          .filter((d) => !p.cases.some((c) => c.docIds.includes(d.id)))
          .map((d) => d.id),
      ),
  );
  function save() {
    requireData(selection.size, "Select at least one source.");
    const taken = new Set(p.cases.map((c) => c.name.toLowerCase()));
    const created = [];
    for (const doc of p.docs.filter((d) => selection.has(d.id))) {
      let name = doc.title;
      for (let n = 2; taken.has(name.toLowerCase()); n++)
        name = doc.title + " (" + n + ")";
      taken.add(name.toLowerCase());
      const attrs = { ...doc.attrs };
      for (const k of standard)
        if (doc[k]) {
          let key = cap(k);
          const existing = new Set(
            Object.keys(attrs).map((a) => a.toLowerCase()),
          );
          for (let i = 1; existing.has(key.toLowerCase()); i++)
            key = "Source " + cap(k) + (i === 1 ? "" : " " + i);
          attrs[key] = doc[k];
        }
      created.push({ id: uid("case"), name, docIds: [doc.id], attrs });
    }
    commit(
      (d) => {
        d.cases = d.cases.concat(created);
      },
      "Created " + created.length + (created.length === 1 ? " case" : " cases"),
    );
    close();
  }
  return (
    <Popup id="gp-seed" title="Create one case per source" close={close}>
      <Form className="gp-form" submit={save}>
        <p className="muted">
          Each case takes its name and initial attributes from its source.
          Sources already assigned to a case start unchecked.
        </p>
        <Membership
          docs={p.docs}
          selection={selection}
          setSelection={setSelection}
        />
        <Actions
          label={
            "Create " +
            selection.size +
            (selection.size === 1 ? " case" : " cases")
          }
        />
      </Form>
    </Popup>
  );
}
function Tags({ r }) {
  const entries = Object.entries(r.attrs || {});
  return entries.length ? (
    <div className="gp-tags">
      {entries.map(([k, v]) => (
        <span key={k}>
          <b>{k}</b> {v || "Unspecified"}
        </span>
      ))}
    </div>
  ) : (
    <span className="muted">None</span>
  );
}
export default function Groups({ p, commit, toast, jump }) {
  const [kind, setKind] = useState("cases"),
    [editing, setEditing] = useState(null);
  const [q, setQ] = useState(""),
    [key, setKey] = useState(""),
    [value, setValue] = useState(""),
    [descending, setDescending] = useState(false);
  const src = kind === "docs",
    items = p[kind],
    definition = types[kind];
  const docs = useMemo(() => idMap(p.docs), [p.docs]);
  const groups = useMemo(() => {
    const map = new Map(p.docs.map((d) => [d.id, []]));
    for (const g of [...p.cases, ...p.sets])
      for (const id of g.docIds) map.get(id)?.push(g);
    return map;
  }, [p]);
  const keys = useMemo(() => attrKeys(items), [items]);
  const values = useMemo(
    () =>
      key ? [...new Set(items.map((r) => attrValue(r, key)))].sort(byName) : [],
    [key, items],
  );
  const filtered = items
    .filter((r) => {
      if (key && value && attrValue(r, key) !== value.slice(1)) return false;
      if (!q.trim()) return true;
      const related = src
        ? groups.get(r.id).map((g) => g.name)
        : r.docIds.map((id) => docs.get(id)?.title);
      const haystack = [
        name(r),
        r.role,
        r.mode,
        r.tenure,
        ...Object.entries(r.attrs || {}).flat(),
        ...related,
      ];
      return contains(haystack.join(" "), q);
    })
    .sort((a, b) => (descending ? -1 : 1) * byName(name(a), name(b)));
  function reset() {
    setKey("");
    setValue("");
    setQ("");
  }
  function navigate(next) {
    setKind(next);
    setEditing(null);
    reset();
    setDescending(false);
  }
  function saveTable() {
    const extra = keys.map((k) => "Attribute · " + k);
    let csv;
    if (src) {
      csv = [
        [
          "Source ID",
          "Source",
          "Role",
          "Mode",
          "Tenure",
          "Cases",
          "Source sets",
          ...extra,
        ],
        ...filtered.map((d) => [
          d.id,
          d.title,
          d.role,
          d.mode,
          d.tenure,
          p.cases
            .filter((g) => g.docIds.includes(d.id))
            .map((g) => g.name)
            .join(" | "),
          p.sets
            .filter((g) => g.docIds.includes(d.id))
            .map((g) => g.name)
            .join(" | "),
          ...keys.map((k) => d.attrs?.[k] || ""),
        ]),
      ];
    } else {
      csv = [
        [
          cap(definition.name) + " ID",
          cap(definition.name),
          "Source ID",
          "Source",
          ...extra,
        ],
        ...filtered.flatMap((r) =>
          (r.docIds.length ? r.docIds : [""]).map((id) => [
            r.id,
            r.name,
            id,
            docs.get(id)?.title || "",
            ...keys.map((k) => r.attrs?.[k] || ""),
          ]),
        ),
      ];
    }
    exportCSV(src ? "source-attributes" : kind, csv);
    toast("Exported " + (csv.length - 1) + " data rows");
  }
  const seed = () => setEditing("seed");
  const create = () => setEditing({ docIds: [], attrs: {} });
  const close = () => setEditing(null);
  return (
    <section className="view gp-root" id="view-groups">
      <div className="gp-head">
        <div>
          <h2>Cases &amp; collections</h2>
          <p className="muted">{definition.description}</p>
        </div>
        <div className="gp-actions">
          <button
            type="button"
            className="btn"
            onClick={saveTable}
            disabled={!filtered.length}
            title="Export filtered rows"
          >
            <Download />
            CSV
          </button>
          {kind === "cases" && !!p.docs.length && (
            <button className="btn" onClick={seed} id="gp-seed-start">
              <ListPlus />
              From sources
            </button>
          )}
          {!src && (
            <button className="btn primary" id="gp-new" onClick={create}>
              <Plus />
              New {definition.name}
            </button>
          )}
        </div>
      </div>
      <div className="gp-tabs" role="group" aria-label="Collection type">
        {Object.entries(types).map(([k, { icon: Icon, title }]) => (
          <button
            key={k}
            type="button"
            data-group-tab={k}
            aria-pressed={kind === k}
            onClick={() => navigate(k)}
          >
            <Icon />
            {title}
            <small>{p[k].length}</small>
          </button>
        ))}
      </div>
      <div className="gp-sheet">
        <div className="gp-tools">
          <Filter
            id="gp-search"
            value={q}
            change={setQ}
            label={"Search " + definition.title.toLowerCase()}
          />
          <select
            aria-label="Filter by attribute"
            className="field"
            id="gp-filter"
            value={key}
            onChange={(e) => {
              setKey(e.target.value);
              setValue("");
            }}
          >
            <option value="">All attributes</option>
            {src &&
              standard.map((k) => (
                <option key={k} value={k}>
                  {cap(k)}
                </option>
              ))}
            {keys.map((k) => (
              <option key={k} value={"attr:" + k}>
                {k}
              </option>
            ))}
          </select>
          {key && (
            <select
              aria-label="Attribute value"
              className="field"
              id="gp-value"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            >
              <option value="">All values</option>
              {values.map((v) => (
                <option key={v} value={"v" + v}>
                  {v || "(Unspecified)"}
                </option>
              ))}
            </select>
          )}
          {(key || q) && (
            <button className="btn" onClick={reset}>
              Reset
            </button>
          )}
          <span role="status" className="muted">
            {filtered.length} of {items.length}
          </span>
        </div>
        {!filtered.length ? (
          <div className="gp-blank">
            <definition.icon />
            <h3>
              {items.length
                ? "No matching results"
                : "No " + definition.title.toLowerCase() + " yet"}
            </h3>
            <p className="muted">
              {items.length
                ? "Try another filter or search term."
                : src
                  ? "Import a document to manage its attributes."
                  : kind === "cases"
                    ? "Create a case for each person or site you want to compare."
                    : "Save a collection to run queries on a subset of documents."}
            </p>
            {items.length ? (
              <button className="btn" onClick={reset}>
                Clear filters
              </button>
            ) : src ? null : (
              <button className="btn" onClick={create}>
                <Plus />
                New {definition.name}
              </button>
            )}
          </div>
        ) : (
          <div
            className="gp-table"
            tabIndex={0}
            role="region"
            aria-label={definition.title}
          >
            <table>
              <thead>
                <tr>
                  <th
                    scope="col"
                    aria-sort={descending ? "descending" : "ascending"}
                  >
                    <button onClick={() => setDescending(!descending)}>
                      {cap(definition.name)}{" "}
                      {descending ? <ArrowUpZA /> : <ArrowDownAZ />}
                    </button>
                  </th>
                  {src ? (
                    standard.map((k) => (
                      <th scope="col" key={k}>
                        {cap(k)}
                      </th>
                    ))
                  ) : (
                    <th scope="col">Linked sources</th>
                  )}
                  <th scope="col">Attributes</th>
                  <th scope="col">Edit</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">
                      <button
                        className="gp-name"
                        onClick={() => (src ? jump(r.id) : setEditing(r))}
                      >
                        {name(r)}
                        {src && <ArrowUpRight />}
                      </button>
                      {src && groups.get(r.id)?.length > 0 && (
                        <span className="gp-linked">
                          {groups
                            .get(r.id)
                            .map((g) => g.name)
                            .join(" · ")}
                        </span>
                      )}
                    </th>
                    {src ? (
                      standard.map((k) => <td key={k}>{r[k] || "–"}</td>)
                    ) : (
                      <td>
                        <div className="gp-links">
                          {r.docIds.map((id) => (
                            <button key={id} onClick={() => jump(id)}>
                              {docs.get(id)?.title}
                              <ArrowUpRight />
                            </button>
                          ))}
                          {!r.docIds.length && (
                            <span className="muted">No sources</span>
                          )}
                        </div>
                      </td>
                    )}
                    <td>
                      <Tags r={r} />
                    </td>
                    <td>
                      <Ico
                        title={"Edit " + name(r)}
                        Icon={Pencil}
                        data-edit-group={r.id}
                        onClick={() => setEditing(r)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {editing === "seed" ? (
        <SeedCases p={p} commit={commit} close={close} />
      ) : (
        editing && (
          <Editor
            item={editing}
            p={p}
            kind={kind}
            commit={commit}
            close={close}
          />
        )
      )}
    </section>
  );
}
