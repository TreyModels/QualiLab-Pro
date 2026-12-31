import { example, validate } from "./model";
const key = "qualilab_pro_workspace_v6",
  store = "workspaces";
let database,
  rev = 0,
  writing = Promise.resolve(),
  dirty = 0,
  conflict = false,
  requested = 0;
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("QualiLabProDB", 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(store))
        req.result.createObjectStore(store);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = req.onblocked = reject;
  });
}
function readDB(name) {
  return new Promise((ok, fail) => {
    const r = database
      .transaction(store, "readonly")
      .objectStore(store)
      .get(name);
    r.onsuccess = () => ok(r.result);
    r.onerror = fail;
  });
}
function normal(w) {
  if (!Array.isArray(w.projects) || !w.projects.length)
    throw Error("Missing projects");
  const projects = w.projects.map((x) => validate(x));
  if (new Set(projects.map((x) => x.id)).size !== projects.length)
    throw Error("Duplicate project IDs");
  return {
    ...w,
    projects,
    activeProjectId: projects.some((x) => x.id === w.activeProjectId)
      ? w.activeProjectId
      : projects[0].id,
  };
}
export async function start() {
  try {
    database = await open();
  } catch {}
  let browser = false,
    damaged = false;
  for (const n of [6, 5, 4, 3]) {
    const arr = [];
    function push(data) {
      if (data)
        try {
          arr.push(normal(typeof data === "string" ? JSON.parse(data) : data));
        } catch {
          damaged = true;
        }
    }
    try {
      push(localStorage.getItem(key.slice(0, -1) + n));
      browser = true;
    } catch {}
    let primary;
    if (database)
      try {
        primary = await readDB(n === 3 ? "main" : "main-v" + n);
        push(primary);
      } catch {
        damaged = true;
      }
    if (n === 6 && database && !primary && arr.length) database = null;
    if (arr.length) {
      const w = arr.sort(
        (a, b) =>
          (b.revision || 0) - (a.revision || 0) ||
          (b.savedAt || 0) - (a.savedAt || 0),
      )[0];
      rev = n === 6 ? w.revision || 0 : 0;
      if (damaged) conflict = true;
      return {
        workspace: w,
        status: damaged
          ? "Storage error · Export now"
          : n === 6
            ? "Saved locally"
            : "Loaded earlier version",
      };
    }
    if (damaged) break;
  }
  if (damaged) conflict = true;
  const p = example();
  return {
    workspace: { activeProjectId: p.id, projects: [p] },
    status: damaged
      ? "Unreadable storage · Export only"
      : database || browser
        ? "Local demo"
        : "Unsaved · Export now",
  };
}
function saveTransaction(w) {
  return new Promise((ok, fail) => {
    const tx = database.transaction(store, "readwrite"),
      s = tx.objectStore(store);
    const read = s.get("main-v6");
    read.onsuccess = () => {
      const old =
        typeof read.result === "string" ? JSON.parse(read.result) : read.result;
      if ((old?.revision || 0) !== rev) {
        conflict = true;
        tx.abort();
        return;
      }
      s.put(w, "main-v6");
    };
    tx.oncomplete = ok;
    tx.onabort = tx.onerror = fail;
  });
}
export function save(workspace, notify) {
  const seq = ++requested;
  dirty = 1;
  notify("Saving…");
  writing = writing.then(async () => {
    if (seq < requested) return;
    if (conflict) {
      notify("Conflict · Export now");
      return;
    }
    const w = { ...workspace, savedAt: Date.now(), revision: rev + 1 };
    try {
      if (database) await saveTransaction(w);
      else {
        const write = () => {
          const old = JSON.parse(localStorage.getItem(key) || "null");
          if ((old?.revision || 0) !== rev) {
            conflict = true;
            throw Error("Conflict");
          }
          localStorage.setItem(key, JSON.stringify(w));
        };
        if (navigator.locks) await navigator.locks.request(key, write);
        else write();
      }
      rev++;
      if (seq === requested) dirty = 0;
      if (!dirty) notify("Saved locally");
    } catch {
      if (seq === requested)
        notify(conflict ? "Conflict · Export now" : "Unsaved · Export now");
    }
  });
}
