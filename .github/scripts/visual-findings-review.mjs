#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SPANISH_ACTIONS = new Set([
  "acceder", "abrir", "actualizar", "añadir", "buscar", "cambiar", "cerrar",
  "comenzar", "comparar", "completar", "confirmar", "continuar", "crear",
  "descargar", "editar", "elegir", "enviar", "entrar", "explorar", "guardar",
  "iniciar", "inscribirse", "ir", "leer", "participar", "pagar", "publicar",
  "registrar", "revisar", "salir", "seleccionar", "solicitar", "subir",
  "votar", "ver", "verificar", "volver"
]);

const TEMPLATE_RULES = new Set([
  "section-height",
  "one-section",
  "one-heading",
  "container-edges",
  "split-pair"
]);

function normalize(value) {
  return String(value || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function classifyVisualFinding(finding, context = {}) {
  const check = String(finding.check || "");
  const selector = String(finding.sel || "");
  const text = String(finding.text || "").trim();
  const language = String(context.language || "es").toLowerCase();
  const appStructure = context.appStructure || "pps-react-spa";

  if (check === "copy-buttons" && language.startsWith("es")) {
    const first = normalize(text).split(/\s+/)[0];
    if (SPANISH_ACTIONS.has(first)) {
      return {
        classification: "false-positive",
        reason: "El detector de copy usa una lista de verbos ingleses. La etiqueta comienza con un infinitivo español válido; no debe juzgarse como si estuviera escrita en inglés."
      };
    }
  }

  if (check === "cut-text" && text === "✳" && selector.includes("public-hub-art")) {
    return {
      classification: "false-positive",
      reason: "El nodo señalado es un glifo decorativo dentro del artwork de una tarjeta, no texto de contenido que deba ajustarse al panel."
    };
  }

  if (check === "stagger" && selector.includes("public-hub-grid") && context.nativeLayout?.cardRowsAligned === true) {
    return {
      classification: "false-positive",
      reason: "Las cajas exteriores de las tarjetas están alineadas en el DOM real; la diferencia detectada procede de los elementos internos del artwork."
    };
  }

  if (check === "stranded-action" && selector.includes("public-hub-result-actions")) {
    return {
      classification: "intentional-sequence",
      reason: "La acción está colocada después de las tres tarjetas de categoría: introducción → opciones → acción de cierre. La distancia por sí sola no demuestra que esté huérfana."
    };
  }

  if (TEMPLATE_RULES.has(check) && appStructure === "pps-react-spa") {
    return {
      classification: "not-applicable",
      reason: "La regla impone el sistema estructural propio de la plantilla Taste (secciones de una/dos pantallas, un único .wrap o columnas con líneas rígidas). P.P.S usa un flujo React con grid y contenedores propios. Se conservan las comprobaciones reales de overflow, clipping y solapamiento del contrato nativo."
    };
  }

  if (check === "centre-axis" && selector.includes(".canyon-pitch") && appStructure === "pps-react-spa") {
    return {
      classification: "not-applicable",
      reason: "El titular pertenece deliberadamente a la columna izquierda de un hero de dos columnas; el contrato visual no exige centrarlo en el eje de toda la pantalla."
    };
  }

  if (check === "effect-kind") {
    return {
      classification: "measurement-required",
      reason: "La cifra de formas dibujadas por segundo es una estimación de geometría, no una medición de CPU, duración de dibujo, frames perdidos ni consumo del dispositivo. Consultar el benchmark del canvas."
    };
  }

  if (check === "hero-enter" || check === "moment-none") {
    return {
      classification: "design-advisory",
      reason: "Son preferencias de estilo de la Skill, no requisitos funcionales universales. No se añade movimiento o un momento decorativo si contradice la dirección visual del producto."
    };
  }

  if (check === "section-tile" || check === "hero-fill") {
    return {
      classification: "needs-human-review",
      reason: "El límite entre hero y siguiente sección puede ser una decisión editorial. Revisar la captura completa y comprobar que no aparezcan texto, controles o contenido cortado."
    };
  }

  if (check === "copy-length") {
    return {
      classification: "needs-human-review",
      reason: "El umbral de palabras se diseñó para copy inglés de páginas comerciales. En P.P.S incluye texto de tarjetas y contenido funcional en español; revisar legibilidad y densidad en la captura, no solo el recuento."
    };
  }

  if (check === "button-styles" || check === "heading-scale" || check === "section-air" || check === "stranded-action") {
    return {
      classification: "needs-human-review",
      reason: "Es una observación estética que requiere comparar la jerarquía, el agrupamiento y la intención visual en la captura real. No es un fallo funcional automático."
    };
  }

  return {
    classification: "needs-human-review",
    reason: "El hallazgo se conserva para revisión visual. No se descarta ni se eleva automáticamente a defecto confirmado."
  };
}

export function buildVisualReview({ consistency, layoutCheck, nativeLayout, canvasBenchmark }) {
  const widths = Array.isArray(consistency?.widths) ? consistency.widths : [];
  const language = "es";
  const appStructure = "pps-react-spa";
  const items = [];

  for (const width of widths) {
    const nativeViewport = (nativeLayout?.viewports || []).find(viewport => viewport.viewport?.width === width.width);
    for (const finding of width.findings || []) {
      const cardRowsAligned = nativeViewport?.metrics?.cardRowsAligned === true;
      const decision = classifyVisualFinding(finding, { language, appStructure, nativeLayout: { cardRowsAligned } });
      items.push({
        viewport: width.width,
        original_severity: finding.sev || "UNKNOWN",
        check: finding.check || "unknown",
        selector: finding.sel || null,
        text: finding.text || "",
        message: finding.msg || "",
        crop: finding.crop || null,
        related_labels: [...String(finding.msg || "").matchAll(/more like it:\s*"([^"]+)"/g)].map(match => match[1]),
        ...decision
      });
    }
  }

  const counts = {};
  for (const item of items) counts[item.classification] = (counts[item.classification] || 0) + 1;
  const raw = {
    findings: items.length,
    fail: items.filter(item => item.original_severity === "FAIL").length,
    warn: items.filter(item => item.original_severity === "WARN").length
  };

  let layoutCompatibility = {
    classification: "not-run",
    note: "No se recibió evidencia del checker original."
  };
  if (layoutCheck?.status === "not-applicable") {
    layoutCompatibility = {
      classification: "not-applicable",
      note: layoutCheck.compatibility_note || "El checker genérico no se ejecutó porque su contrato estructural no corresponde a P.P.S y está sustituido por el contrato nativo de la aplicación."
    };
  } else if (layoutCheck?.status === "partial-compatibility-structural-contract") {
    layoutCompatibility = {
      classification: "unsupported",
      note: layoutCheck.compatibility_note || "El checker original no pudo completar el análisis debido a una estructura DOM incompatible."
    };
  } else if (layoutCheck?.status) {
    layoutCompatibility = {
      classification: layoutCheck.status,
      note: layoutCheck.compatibility_note || null
    };
  }

  const layoutStatus = nativeLayout?.status || "not-run";
  const canvasMetrics = canvasBenchmark?.viewports || [];
  const canvasAssessment = canvasMetrics.length
    ? (canvasMetrics.some(item => item.assessment === "review") ? "review" : "measured")
    : "not-run";

  return {
    schema: 1,
    project: {
      repository: "rc3dl/P.P.S",
      framework: "React SPA",
      language: "es",
      layout_contract: "P.P.S native DOM/grid; no forced .wrap or fixed one-screen sections"
    },
    source_preservation: {
      original_skill_checker_modified: false,
      raw_reports_preserved: true,
      rule: "Clasificar hallazgos no modifica ni oculta los informes originales."
    },
    raw_consistency_counts: raw,
    classified_counts: counts,
    layout_checker: layoutCompatibility,
    native_layout_contract: {
      status: layoutStatus,
      note: "Mide el DOM y los límites reales de P.P.S. No inyecta .wrap ni modifica la página."
    },
    canvas_benchmark: {
      status: canvasAssessment,
      note: "La tasa de formas dibujadas se mantiene como dato del checker; las conclusiones de rendimiento se basan en las mediciones del benchmark."
    },
    items,
    unclassified_policy: "Cualquier regla no reconocida se conserva como needs-human-review; nunca se transforma automáticamente en PASS."
  };
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function main() {
  const args = process.argv.slice(2);
  const get = (name, fallback) => {
    const index = args.indexOf("--" + name);
    return index >= 0 ? args[index + 1] : fallback;
  };
  const consistencyPath = path.resolve(get("consistency", "artifacts/skills-audit/taste-consistency/report.json"));
  const layoutPath = path.resolve(get("layout-check", "artifacts/skills-audit/probe-design-taste-frontend-layout-check.json"));
  const nativePath = path.resolve(get("native-layout", "artifacts/skills-audit/pps-layout-contract/report.json"));
  const canvasPath = path.resolve(get("canvas", "artifacts/skills-audit/pps-canvas-benchmark/report.json"));
  const outPath = path.resolve(get("out", "artifacts/skills-audit/visual-review/summary.json"));

  const consistency = fs.existsSync(consistencyPath) ? readJson(consistencyPath) : { widths: [] };
  const layoutCheck = fs.existsSync(layoutPath) ? readJson(layoutPath) : null;
  const nativeLayout = fs.existsSync(nativePath) ? readJson(nativePath) : null;
  const canvasBenchmark = fs.existsSync(canvasPath) ? readJson(canvasPath) : null;
  const review = buildVisualReview({ consistency, layoutCheck, nativeLayout, canvasBenchmark });

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(review, null, 2) + "\n");
  console.log(JSON.stringify({
    raw: review.raw_consistency_counts,
    classified: review.classified_counts,
    layout_checker: review.layout_checker.classification,
    native_layout: review.native_layout_contract.status,
    canvas: review.canvas_benchmark.status,
    output: outPath
  }, null, 2));
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) main();
