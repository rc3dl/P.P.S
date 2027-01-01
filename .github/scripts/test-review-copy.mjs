import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { chromium } from "@playwright/test";
import { copyWarnings, readCopy, skim } from "./review-copy.mjs";

const executablePath = process.env.CHROMIUM_PATH || undefined;
const skip = !existsSync(executablePath || chromium.executablePath()) && "no hay navegador instalado";
const copy = ({ headings = [], buttons = [], blocks = [] }) => copyWarnings({ headings, buttons, blocks });

test("wording that helps nobody is reported with the words themselves", () => {
  const list = copy({
    headings: ["Cada pieza cuenta"], buttons: ["Más información", "Pedir turno"],
    blocks: ["Aquí verás tus platos.", "Somos líderes en tortas, con miles de clientes.", "Pide con tres días de anticipación.", "Avisa con TRES días de anticipación.", "Escribe: tres días de anticipación.", "palabra ".repeat(61).trim()]
  }).join("\n");
  for (const trait of [/al pulsar: "Más información"\./, /"aquí verás"/, /"cada pieza cuenta"/, /"líderes en", "miles de clientes"/, /"tres días de anticipación \(3 veces\)"/, /más de 60/, /ningún precio/]) assert.match(list, trait);
});
test("facts said once, with a price or its gap, pass clean", () => {
  const blocks = ["Un parche toma 20 minutos.", "No reparamos motores eléctricos.", "Abrimos de martes a sábado.", "Tu mejor bicicleta también cabe.", "Te avisamos por WhatsApp."];
  assert.deepEqual(copy({ headings: ["Parches en Barranco"], buttons: ["Pedir turno por WhatsApp"], blocks: [...blocks, "Desde S/ 15."] }), []);
  assert.deepEqual(copy({ blocks: [...blocks, ...Array(3).fill("[PORCIONES] porciones, S/ [PRECIO].")] }), []);
});
test("the page is read as it is shown: hidden text, menus and code stay out", { skip }, async () => {
  const browser = await chromium.launch({ executablePath });
  try {
    const page = await browser.newPage();
    await page.setContent('<nav><a href="#p" style="padding:10px">Precios</a></nav><h1>Pan de hoy</h1><p hidden>Secreto</p><p>Sale a las 6.</p><p><a href="https://wa.me/1">Apartar pan</a></p><button>+</button><script>"Aquí verás"</script>');
    const seen = await readCopy(page);
    assert.deepEqual(seen, { headings: ["Pan de hoy"], buttons: ["Apartar pan"], blocks: ["Sale a las 6."] });
    assert.match(skim(seen).join("\n"), /- Pan de hoy\nBotones: Apartar pan$/);
  } finally { await browser.close(); }
});
test("the writing guides stay short enough to read in one chat", () => {
  for (const name of ["TEXTOS.md", "TEXTOS-EJEMPLOS.md"]) assert.ok(Buffer.byteLength(readFileSync("chatgpt-gratis/" + name)) < 6656, name);
});
