import {
  uid,
  parseCSV,
  risDocs,
  csv,
  idMap,
  pathOf,
  requireData,
  validate,
} from "./model";
import mammoth from "mammoth/mammoth.browser.min.js";
export function download(name, data, type = "text/plain;charset=utf-8") {
  const file = new Blob([data], { type }),
    el = document.createElement("a");
  el.href = URL.createObjectURL(file);
  el.download = name;
  document.body.appendChild(el);
  el.click();
  el.remove();
  setTimeout(() => URL.revokeObjectURL(el.href), 10000);
}
export function backup(p) {
  download(
    (p.name.replace(/[^\p{L}\p{N}_-]+/gu, "_") || "project") + ".json",
    JSON.stringify(p, null, 2),
    "application/json",
  );
}
export async function share(p) {
  const file = new File([JSON.stringify(p)], "QualiLab.json", {
    type: "application/json",
  });
  try {
    if (navigator.canShare?.({ files: [file] }))
      return await navigator.share({ files: [file], title: p.name });
  } catch (e) {
    if (e.name === "AbortError") return;
  }
  backup(p);
}
export const exportCSV = (name, rows) =>
  download(name + ".csv", csv(rows), "text/csv;charset=utf-8");
export function quotes(p) {
  const ds = idMap(p.docs),
    cs = idMap(p.codes);
  return [
    [
      "Source",
      "Role",
      "Mode",
      "Tenure",
      "Parent",
      "Code",
      "Passage",
      "Start",
      "End (exclusive)",
    ],
    ...p.spans.map((s) => {
      const d = ds.get(s.docId);
      return [
        d.title,
        d.role,
        d.mode,
        d.tenure,
        cs.get(cs.get(s.codeId).parentId)?.name || "",
        cs.get(s.codeId).name,
        d.content.slice(s.start, s.end),
        s.start,
        s.end,
      ];
    }),
  ];
}
export function codebook(p) {
  const lines = ["# " + p.name + " · Codebook"];
  function list(id, level) {
    for (const c of p.codes.filter((x) => (x.parentId || null) === id)) {
      lines.push(
        "  ".repeat(level) +
          "- **" +
          c.name +
          "** (" +
          p.spans.filter((s) => s.codeId === c.id).length +
          " direct) " +
          c.desc,
      );
      list(c.id, level + 1);
    }
  }
  list(null, 0);
  return lines.join("\n");
}
export function qdc(p) {
  requireData(p.codes.length, "Add a code before exporting a codebook.");
  const ns = "urn:QDA-XML:codebook:1.0",
    doc = document.implementation.createDocument(ns, "CodeBook"),
    root = doc.documentElement;
  root.setAttribute("origin", "QualiLab Pro");
  function node(parent, tag) {
    const el = doc.createElementNS(ns, tag);
    parent.appendChild(el);
    return el;
  }
  function tree(parent, id) {
    for (const c of p.codes.filter((x) => (x.parentId || null) === id)) {
      const el = node(parent, "Code");
      for (const [k, v] of Object.entries({
        name: c.name,
        guid: c.guid,
        isCodable: "true",
        color: c.color,
      }))
        el.setAttribute(k, v);
      if (c.desc) node(el, "Description").textContent = c.desc;
      tree(el, c.id);
    }
  }
  tree(node(root, "Codes"), null);
  return (
    '<?xml version="1.0" encoding="utf-8"?>\n' +
    new XMLSerializer().serializeToString(doc)
  );
}
export function parseQDC(src) {
  const xml = new DOMParser().parseFromString(src, "application/xml"),
    out = [];
  requireData(
    xml.documentElement.localName === "CodeBook" &&
      !xml.querySelector("parsererror"),
    "Invalid codebook",
  );
  function tree(parent, parentId, depth) {
    requireData(depth <= 100, "Hierarchy too deep");
    for (const el of parent.children)
      if (el.localName === "Code") {
        const c = {
          id: uid("c"),
          parentId,
          guid:
            el.getAttribute("guid")?.replace(/^\{(.+)\}$/, "$1") ||
            crypto.randomUUID(),
          name: el.getAttribute("name"),
          color: el.getAttribute("color") || "#157962",
          desc:
            Array.from(el.children).find((d) => d.localName === "Description")
              ?.textContent || "",
        };
        if (/^#[a-f0-9]{3}$/i.test(c.color))
          c.color = "#" + [...c.color.slice(1)].map((v) => v + v).join("");
        if (/^#[a-f0-9]{8}$/i.test(c.color)) c.color = "#" + c.color.slice(-6);
        requireData(!!c.name, "Missing code name");
        out.push(c);
        tree(el, c.id, depth + 1);
      }
  }
  const group = Array.from(xml.documentElement.children).find(
    (el) => el.localName === "Codes",
  );
  requireData(group, "Missing Codes element");
  tree(group, null, 0);
  requireData(
    new Set(out.map((c) => c.guid.toLowerCase())).size === out.length,
    "Duplicate code IDs in this codebook.",
  );
  return validate({ docs: [], codes: out }).codes;
}
export async function parseFiles(files) {
  const docs = [];
  for (const f of files) {
    const ext = f.name.toLowerCase().split(".").pop();
    if (["qdc", "json"].includes(ext)) {
      requireData(
        files.length === 1,
        "Select one backup or codebook at a time.",
      );
      const raw = await f.text();
      return ext === "json"
        ? { project: validate(JSON.parse(raw)) }
        : {
            codes: parseQDC(raw),
            warning: /<([a-z]+:)?Sets\b|isCodable\s*=\s*['"](?:false|0)/i.test(
              raw,
            ),
          };
    }
    requireData(
      ["md", "txt", "csv", "ris", "docx"].includes(ext),
      "Unsupported file type.",
    );
    const content =
      ext === "docx"
        ? (await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() }))
            .value
        : await f.text();
    requireData(content.trim(), "Empty file.");
    if (ext === "csv") docs.push(...parseCSV(content));
    else if (ext === "ris") docs.push(...risDocs(content));
    else
      docs.push({
        title: f.name.replace(/\.[^.]+$/, ""),
        content,
        id: uid("doc"),
        role: "",
        tenure: "",
        mode: "",
        attrs: {},
      });
  }
  return { docs };
}
