import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pageProblems, parseApproval, placeholders, publish, siteAddress, waitForPage } from "./publish-pages.mjs";

const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
function project() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "publicar-")), remote = path.join(base, "remote.git"), root = path.join(base, "copia");
  git(base, "init", "-q", "--bare", remote);
  git(base, "init", "-q", "-b", "trabajo", root);
  git(root, "remote", "add", "origin", remote);
  const write = (name, text) => { const file = path.join(root, name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
  const save = (branch = "trabajo") => { git(root, "add", "-A"); git(root, "commit", "-q", "--allow-empty", "-m", "x"); git(root, "push", "-q", "origin", `HEAD:${branch}`); };
  const approve = version => write("paginas/pan/publicar.json", JSON.stringify({ version, aprobado: "sí, publícala" }));
  const served = () => git(base, "--git-dir", remote, "ls-tree", "-r", "--name-only", "publicado").split("\n");
  const show = file => git(base, "--git-dir", remote, "show", `publicado:${file}`);
  return { base, root, remote, write, save, approve, served, show };
}
const PAGE = '<title>Pan</title><a href="https://wa.me/51999?text=Hola">Pedir</a><img src="foto.jpg" alt="Pan">';

test("only approved pages are published, without private notes", () => {
  const p = project();
  p.write("paginas/pan/index.html", PAGE); p.write("paginas/pan/foto.jpg", "x");
  p.write("paginas/pan/ficha.md", "privado"); p.write("paginas/pan/diario.md", "privado"); p.write("paginas/pan/portada-a.html", "x");
  p.write("paginas/pan/CREDITOS.md", "- Basado en: https://a.b/c | Ana | MIT | Cambios: color"); p.write("paginas/licencias/MIT.txt", "MIT");
  p.write("paginas/otra/index.html", PAGE);
  p.save();
  assert.deepEqual(publish({ root: p.root, branch: "trabajo" }).report, []);
  assert.throws(() => p.served());
  p.approve(1); p.save();
  assert.equal(publish({ root: p.root, branch: "trabajo" }).report[0].status, "publicada");
  assert.deepEqual(p.served(), ["publicado.json", "sitio/404.html", "sitio/pan/creditos.txt", "sitio/pan/foto.jpg", "sitio/pan/index.html", "sitio/pan/licencias/MIT.txt", "sitio/pan/publicacion.txt"]);
  fs.rmSync(p.base, { recursive: true });
});

test("visitors see a change only when the version goes up, and a bad version leaves the old one online", () => {
  const p = project(), run = (branch = "trabajo") => publish({ root: p.root, branch }).report[0];
  p.write("paginas/pan/index.html", "uno"); p.approve(1); p.save(); run();
  p.write("paginas/pan/index.html", "dos"); p.save();
  assert.equal(run().status, "igual");
  assert.equal(p.show("sitio/pan/index.html"), "uno");
  p.approve(2); p.save();
  assert.equal(run().status, "publicada");
  assert.equal(p.show("sitio/pan/index.html"), "dos");
  p.write("paginas/pan/index.html", "[TELÉFONO]"); p.approve(3); p.save();
  assert.equal(run().status, "error");
  assert.equal(p.show("sitio/pan/index.html"), "dos");
  fs.rmSync(path.join(p.root, "paginas/pan/publicar.json")); p.save();
  assert.equal(run().status, "retirada");
  assert.ok(!p.served().some(name => name.startsWith("sitio/pan/")));
  fs.rmSync(p.base, { recursive: true });
});

test("another branch cannot overwrite, remove or revive a page while its own branch exists", () => {
  const p = project();
  p.write("paginas/pan/index.html", "uno"); p.approve(1); p.save(); p.save("copia"); publish({ root: p.root, branch: "trabajo" });
  p.write("paginas/pan/index.html", "viejo"); p.approve(7); p.save("copia");
  assert.match(publish({ root: p.root, branch: "copia" }).report[0].problems[0], /rama trabajo/);
  assert.equal(p.show("sitio/pan/index.html"), "uno");
  fs.rmSync(path.join(p.root, "paginas/pan/publicar.json")); p.save("copia");
  assert.deepEqual(publish({ root: p.root, branch: "copia" }).report, []);
  assert.equal(p.show("sitio/pan/index.html"), "uno");
  p.approve(8); p.save("copia"); git(p.root, "push", "-q", "origin", ":trabajo");
  assert.equal(publish({ root: p.root, branch: "copia" }).report[0].status, "publicada");
  fs.rmSync(p.base, { recursive: true });
});

test("missing data is found in text, links and scripts, and normal code is not", () => {
  assert.deepEqual(placeholders('<p>[DIRECCIÓN DEL LOCAL]</p><a href="https://wa.me/NUMERO?text=a">x</a><script>const w = "[WHATSAPP PENDIENTE]"; a[INDEX]; b = [1, 2]</script>'), ["[DIRECCIÓN DEL LOCAL]", "[WHATSAPP PENDIENTE]", "wa.me/NUMERO"]);
  assert.deepEqual(placeholders('<p>[tu horario]</p>'), ["[tu horario]"]);
  assert.deepEqual(placeholders('<style>.a[hidden]{} [data-open]{}</style><script>const el = document.querySelector("[data-open]"); list[i]</script><a href="tel:+51 999">x</a><!-- [NOTA] -->'), []);
});

test("files that would be missing on the internet stop the page", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pagina-")), page = path.join(root, "index.html");
  fs.writeFileSync(path.join(root, "foto uno.jpg"), "x");
  fs.writeFileSync(page, '<img src="foto%20uno.jpg"><a href="#a">a</a><a href="mailto:a@b.co">a</a><img src="data:image/gif;base64,AA"><script>x = `<img src="${y}">`</script>');
  assert.deepEqual(pageProblems(root), []);
  fs.writeFileSync(page, '<img src="Foto%20uno.jpg"><img src="/foto.jpg"><a href="../otra/">a</a><a href="diario.md">a</a>');
  assert.equal(pageProblems(root).length, 4);
  fs.rmSync(page);
  assert.match(pageProblems(root)[0], /index\.html/);
  fs.rmSync(root, { recursive: true });
});

test("approval needs the owner's words and the address must be a plain https link", () => {
  assert.equal(parseApproval('{"version":2,"aprobado":"dale"}').version, 2);
  for (const bad of ["{", "null", '{"version":1}', '{"version":"1","aprobado":"sí"}', '{"version":1,"aprobado":"[PALABRAS]"}']) assert.ok(parseApproval(bad).error, bad);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sitio-")), set = value => fs.writeFileSync(path.join(root, "sitio.json"), value);
  assert.deepEqual(siteAddress(root), {});
  set('{"direccion":"https://x.pages.dev"}'); assert.equal(siteAddress(root).address, "https://x.pages.dev/");
  for (const bad of ['{"direccion":"http://x.dev"}', "{", '{"direccion":"x"}']) { set(bad); assert.ok(siteAddress(root).error); }
  fs.rmSync(root, { recursive: true });
});

test("a link only counts when it shows this version", async () => {
  let text = "pan v1 a";
  const server = http.createServer((request, answer) => answer.end(request.url.includes("publicacion.txt") ? text + "\n" : "hola"));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/pan/`, fast = { tries: 2, pause: 10 };
  assert.equal(await waitForPage(url, "pan v1 a", fast), true);
  text = "<html>otra cosa</html>";
  assert.equal(await waitForPage(url, "pan v1 a", fast), false);
  server.close();
});

test("shared libraries travel with the page that uses them, and a missing one stops it", () => {
  const p = project(), run = () => publish({ root: p.root, branch: "trabajo" }).report[0];
  p.write("paginas/librerias/mapa.js", "x"); p.write("paginas/librerias/LICENCIAS.md", "MIT");
  p.write("paginas/pan/index.html", '<script src="../librerias/falta.js"></script>'); p.approve(1); p.save();
  assert.equal(run().status, "error");
  p.write("paginas/pan/index.html", '<script src="../librerias/mapa.js"></script>'); p.save();
  assert.equal(run().status, "publicada");
  p.write("paginas/pan/piezas/guia.jsx", "const [zona, setZona] = useState(LISTA[0]); const TEL = '[NÚMERO]';"); p.approve(2); p.save();
  assert.equal(run().status, "error", "a JSX piece with a missing phone must not go live");
  assert.ok(p.served().includes("sitio/librerias/mapa.js") && p.served().includes("sitio/librerias/licencias.txt"));
  fs.rmSync(p.base, { recursive: true });
});
