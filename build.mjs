import { fieldGuide } from "./src/manual.js";
import { build } from "esbuild";
import {
  readFileSync as read,
  writeFileSync as write,
  mkdirSync,
  readdirSync,
} from "node:fs";
const options = {
  entryPoints: ["src/index.jsx"],
  bundle: true,
  write: false,
  minify: true,
  outfile: "dist/work.js",
  jsx: "automatic",
  target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' },
  legalComments: "inline",
};
const { outputFiles: files } = await build(options);
const font = read(
  "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
).toString("base64");
const css = files.find((f) => f.path.endsWith(".css")).text;
const js = files.find((f) => f.path.endsWith(".js")).text;
const licenses = [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "chart.js",
  "papaparse",
  "mammoth",
  "@fontsource-variable/inter",
  "fflate",
].map((pkg) => {
  const path = "node_modules/" + pkg + "/",
    file = readdirSync(path).find((f) => /^licen[sc]e/i.test(f));
  return pkg + "\n" + (file ? read(path + file, "utf8") : "");
});
const out = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#112f30"><title>QualiLab Pro | Research workspace</title><style>@font-face{font-family:Inter;src:url(data:font/woff2;base64,${font}) format('woff2');font-weight:100 900}${css}</style></head><body><div id="root"><p>Opening QualiLab Pro…</p></div><noscript>Open this file in a browser with JavaScript enabled.</noscript><script>${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>\n<!-- ${licenses.join("\n\n").replaceAll("--", "- -")} -->`;
mkdirSync("dist", { recursive: true });
write("dist/QualiLab-Pro.html", out);
console.log("Built standalone workbench", Buffer.byteLength(out), "bytes");

write("dist/QualiLab-Guide.html", fieldGuide());
