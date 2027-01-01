#!/usr/bin/env node
// Turns paginas/NOMBRE/piezas/x.jsx into x.js, a plain script the page can load without installing anything.
// React components work as they are: "react" resolves to Preact, about ten times lighter. Only bundles, never runs them.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const MAX_KB = 260;
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const require = createRequire(import.meta.url);
const ALIAS = { react: "preact/compat", "react-dom": "preact/compat", "react-dom/client": "preact/compat/client", "react/jsx-runtime": "preact/jsx-runtime", preact: "preact", "preact/hooks": "preact/hooks", "motion/react": "motion/react", motion: "motion", clsx: "clsx" };
const OWNERS = { preact: "Preact, Copyright (c) 2015-present Jason Miller", motion: "Motion, Copyright (c) 2024 Motion (motion.dev) B.V.", "framer-motion": "Framer Motion, Copyright (c) 2018 Framer B.V.", "motion-dom": "Motion, Copyright (c) 2024 Motion (motion.dev) B.V.", "motion-utils": "Motion, Copyright (c) 2024 Motion (motion.dev) B.V.", clsx: "clsx, Copyright (c) Luke Edwards" };
const MIT = `Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions: The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

// Puts the component where the page says data-pieza="x". What was written there stays until the component has drawn itself,
// so the page is still useful without JavaScript or if the component breaks.
const mount = (file, name) => `
import { h, render, Component } from "preact";
import Pieza from ${JSON.stringify("./" + file)};
class Red extends Component {
  componentDidCatch(error) { console.error("pieza ${name}:", error); this.props.falla(); }
  render() { return this.props.children; }
}
const poner = () => document.querySelectorAll('[data-pieza="${name}"]').forEach(sitio => {
  if (sitio.dataset.lista) return;
  sitio.dataset.lista = "si";
  const antes = [...sitio.childNodes], nueva = document.createElement("div");
  let datos = {}, rota = false;
  try { datos = JSON.parse(sitio.dataset.datos || "{}"); } catch { console.error("pieza ${name}: data-datos no es JSON"); }
  const falla = () => { rota = true; sitio.replaceChildren(...antes); };
  sitio.append(nueva);
  try { render(h(Red, { falla }, h(Pieza, datos)), nueva); } catch (error) { console.error("pieza ${name}:", error); falla(); }
  if (!rota) antes.forEach(nodo => nodo.remove());
});
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", poner) : poner();`;

const fence = folder => ({ name: "fence", setup(api) {
  api.onResolve({ filter: /.*/ }, args => {
    if (args.pluginData === "free") return;
    const inside = /[\\/]node_modules[\\/]/.test(args.importer); // packages may use each other, but React is always Preact
    if (ALIAS[args.path] && (!inside || /^react/.test(args.path))) return api.resolve(ALIAS[args.path], { kind: args.kind, resolveDir: path.dirname(require.resolve("preact/package.json")), pluginData: "free" });
    if (inside) return;
    if (/^\.\.?\//.test(args.path)) {
      const full = path.resolve(args.resolveDir, args.path);
      if (full.startsWith(path.resolve(folder) + path.sep)) return;
      return { errors: [{ text: `"${args.path}" está fuera de la carpeta piezas: copia ahí lo que necesites` }] };
    }
    return { errors: [{ text: `"${args.path}" no está disponible. Puedes importar react, motion/react, clsx y archivos de esta carpeta` }] };
  });
} });

export async function compilePiece(file) {
  const folder = path.dirname(file), name = path.basename(file).replace(/\.[jt]sx$/, "");
  if (!NAME.test(name)) return { name, error: "el nombre solo puede tener minúsculas sin tilde, números y guiones" };
  if (!/(^|[;}\n])\s*export\s+default\b|\bexport\s*\{[^}]*\bdefault\b/m.test(fs.readFileSync(file, "utf8"))) return { name, error: "falta `export default function Nombre() {...}`" };
  let result;
  try {
    result = await build({
      stdin: { contents: mount(path.basename(file), name), resolveDir: folder, sourcefile: "montaje.js", loader: "js" },
      bundle: true, minify: true, write: false, metafile: true, format: "iife", target: "es2020", charset: "utf8", legalComments: "none", logLevel: "silent",
      jsx: "automatic", jsxImportSource: "react", loader: { ".js": "jsx", ".svg": "text", ".css": "empty" }, define: { "process.env.NODE_ENV": '"production"' },
      plugins: [fence(folder)],
    });
  } catch (error) {
    const [first] = error.errors ?? [], at = first?.location;
    return { name, error: first ? `${first.text}${at?.file && !/montaje/.test(at.file) ? ` (${path.basename(at.file)}, línea ${at.line}: ${at.lineText.trim().slice(0, 100)})` : ""}` : error.message };
  }
  const used = new Set(Object.keys(result.metafile.inputs).map(input => input.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1]).map(item => OWNERS[item]).filter(Boolean));
  const code = `/* Hecho por GitHub desde ${path.basename(file)}: cambia ese archivo, no este.\nIncluye ${[...used].join("; ")}. Licencia MIT: ${MIT} */\n` + result.outputFiles[0].text;
  const kb = Math.round(Buffer.byteLength(code) / 1000);
  return kb > MAX_KB ? { name, error: `pesa ${kb} KB y el máximo es ${MAX_KB}: quita datos o dibujos pegados dentro` } : { name, code, kb };
}

// A piece can work and still be a plain form. These are the signs that can be read in its source.
export function simpleSigns(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, ""), signs = [];
  if (!/<(motion\.)?(svg|canvas|img|picture)\b/.test(code)) signs.push("es un formulario: no tiene dibujo ni foto. La primera elección se hace tocando el objeto, y el objeto cambia con cada respuesta");
  else if (!/<(motion\.)?(g|path|circle|ellipse|rect|image|img)\b[^>]*(animate=|className=\{|style=\{|fill=\{|src=\{|\bd=\{)/.test(code)) signs.push("el dibujo no cambia con lo que se elige: es un adorno");
  if (/>\s*0[1-9]\s*</.test(code)) signs.push("lleva pasos numerados 01, 02: es plantilla. Sobran si las elecciones son dos o tres");
  const tiny = [...code.matchAll(/font-size:\s*(\.\d+|0\.\d+)rem/g)].filter(match => Number(match[1]) < .9).length;
  if (tiny) signs.push(`tiene ${tiny} textos de menos de 15 px`);
  if (/letter-spacing:\s*\.(0[5-9]|[1-9])[^}]*text-transform:\s*uppercase|text-transform:\s*uppercase[^}]*letter-spacing:\s*\.(0[5-9]|[1-9])/.test(code)) signs.push("tiene etiquetas pequeñas en mayúsculas separadas: delatan plantilla");
  if (/border-left:\s*[3-9]px/.test(code)) signs.push("tiene una caja con raya de color a la izquierda: delata plantilla");
  return signs;
}

export async function compileAll(root = "paginas") {
  const report = [];
  if (!fs.existsSync(root)) return report;
  for (const page of fs.readdirSync(root, { withFileTypes: true }).filter(item => item.isDirectory())) {
    const folder = path.join(root, page.name, "piezas");
    if (!fs.existsSync(folder)) continue;
    // Components that start with a capital letter are parts of another one, as in React.
    const files = fs.readdirSync(folder).filter(file => /\.[jt]sx$/.test(file) && !/^[A-Z]/.test(file)).sort(), lines = [];
    const html = fs.existsSync(path.join(root, page.name, "index.html")) ? fs.readFileSync(path.join(root, page.name, "index.html"), "utf8") : "";
    for (const file of files) {
      const { name, code, kb, error } = await compilePiece(path.join(folder, file)), target = path.join(folder, name + ".js");
      if (error) { fs.rmSync(target, { force: true }); lines.push(`- FALLO ${file}: ${error}.`); }
      else {
        fs.writeFileSync(target, code);
        lines.push(`- OK ${file}: \`piezas/${name}.js\`, ${kb} KB.${!html ? "" : !html.includes(`piezas/${name}.js`) ? ` FALTA en la página: \`<script src="piezas/${name}.js" defer></script>\`.` : !new RegExp(`data-pieza=["']?${name}\\b`).test(html) ? ` FALTA en la página el sitio: \`<div data-pieza="${name}">...</div>\`.` : ""}`);
      }
      if (!error) {
        // Parts in other files count as the same piece.
        const signs = simpleSigns([file, ...fs.readdirSync(folder).filter(item => /^[A-Z].*\.[jt]sx$/.test(item))].map(item => fs.readFileSync(path.join(folder, item), "utf8")).join("\n"));
        lines.push(...signs.map(sign => `  - SIMPLE: ${sign}.`));
      }
      report.push({ page: page.name, file, error });
    }
    if (files.length) fs.writeFileSync(path.join(folder, "resultado.md"), ["# Piezas de " + page.name, "", "Lo escribe GitHub cada vez que guardas una pieza.", "", ...lines, ""].join("\n"));
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const report = await compileAll();
  for (const item of report) console.log(`${item.error ? "FALLO" : "OK"} ${item.page}/piezas/${item.file}${item.error ? ": " + item.error : ""}`);
  if (!report.length) console.log("No hay piezas.");
}
