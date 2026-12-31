import { useRef, useLayoutEffect, useState } from "react";
import { Search, X } from "lucide-react";
export function Ico({ Icon, title, ...rest }) {
  return (
    <button
      type="button"
      className="ico"
      aria-label={title}
      title={title}
      {...rest}
    >
      <Icon />
    </button>
  );
}
export const Dot = ({ c }) => (
  <b className="spot" style={{ background: c?.color }} />
);
export const Filter = ({ id, value, change, label }) => (
  <label className="searchbox">
    <Search />
    <input
      type="search"
      id={id}
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(e) => change(e.target.value)}
    />
  </label>
);
export function Popup({ id = "pop", title, close, children, wide = false }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const el = ref.current;
    el.showModal();
    el.querySelector(
      "input:not([type=file],[type=checkbox]),textarea",
    )?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog
      id={id}
      ref={ref}
      aria-label={title}
      className={"modal " + (wide ? "wide" : "")}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div id="popup">
        <div className="line">
          <h2>{title}</h2>
          <Ico title="Close" data-close-modal={id} onClick={close} Icon={X} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Form({ submit, children, ...props }) {
  const [error, setError] = useState("");
  return (
    <form
      {...props}
      onSubmit={(e) => {
        e.preventDefault();
        try {
          submit(Object.fromEntries(new FormData(e.currentTarget)));
        } catch (e) {
          setError(e.message);
        }
      }}
    >
      {children}
      {error && (
        <p className="danger" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
export function Actions({ label, remove, children }) {
  return (
    <div className="line footer">
      {remove && (
        <button
          type="button"
          id="remove"
          className="btn danger"
          onClick={remove}
        >
          Delete
        </button>
      )}
      {children}
      <div className="grow" />
      <button className="btn primary" type="submit">
        {label}
      </button>
    </div>
  );
}
export function Options({ items }) {
  return items.map((c) => (
    <option key={c.id} value={c.id}>
      {c.name || c.title}
    </option>
  ));
}
export const textLabel = (m, p) =>
  m.docId
    ? (m.start != null ? "Passage" : "Source") +
      " · " +
      (p.docs.find((d) => d.id === m.docId)?.title || "Removed")
    : m.codeId
      ? "Code · " + (p.codes.find((c) => c.id === m.codeId)?.name || "Removed")
      : m.linkLabel || "Project";
export function Snippet({ d, s }) {
  return s.start == null ? (
    d.title
  ) : (
    <>
      {s.start > 45 ? "…" : ""}
      {d.content.slice(Math.max(0, s.start - 45), s.start)}
      <mark>{d.content.slice(s.start, s.end)}</mark>
      {d.content.slice(s.end, s.end + 60)}
      {s.end + 60 < d.content.length ? "…" : ""}
    </>
  );
}
