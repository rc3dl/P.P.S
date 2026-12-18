// Exportaciones de P.P.S. a Excel (.xlsx) y PDF. Se carga bajo demanda desde el panel administrativo.
const LOADERS = {
  participants: async () => { const m = await import("./reports/participants.js"); return { xlsx: m.buildParticipantsWorkbook, pdf: m.buildParticipantsPdf }; },
  proposals: async () => { const m = await import("./reports/proposals.js"); return { xlsx: m.buildProposalsWorkbook, pdf: m.buildProposalsPdf }; },
  votes: async () => { const m = await import("./reports/votes.js"); return { xlsx: m.buildVotesWorkbook, pdf: m.buildVotesPdf }; },
  results: async () => { const m = await import("./reports/results.js"); return { xlsx: m.buildResultsWorkbook, pdf: m.buildResultsPdf }; },
  audit: async () => { const m = await import("./reports/audit.js"); return { xlsx: m.buildAuditWorkbook, pdf: m.buildAuditPdf }; },
};

export const FILE_BASENAMES = Object.freeze({
  participants: "pps-participantes",
  proposals: "pps-propuestas",
  votes: "pps-votos-y-revision",
  results: "pps-resultados-por-propuesta",
  audit: "pps-auditoria",
});
export const MIME = Object.freeze({
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
});

export function exportFileName(kind, format, date = new Date()) {
  const base = FILE_BASENAMES[kind];
  if (!base || !MIME[format]) throw new Error("Tipo de exportación no válido.");
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Panama" }).format(date);
  return `${base}-${day}.${format}`;
}

const LOGO_PATH = "insignia-640.webp";

// Reutiliza la insignia oficial ya incluida en public/. Excel recibe PNG transparente;
// el motor PDF recibe JPEG aplanado sobre blanco. Se transforma todo en memoria.
export async function loadLogo(url) {
  let bitmap = null;
  let objectUrl = null;
  try {
    const base = import.meta.env?.BASE_URL || "/";
    const candidates = url ? [url] : [base + LOGO_PATH, base + "Insignia-promocion-2027.png"];
    let source = null;
    for (const candidate of candidates) {
      try {
        const response = await fetch(candidate);
        if (response.ok) { source = await response.blob(); break; }
      } catch { /* Prueba el siguiente nombre compatible. */ }
    }
    if (!source) return null;
    if (typeof createImageBitmap === "function") {
      bitmap = await createImageBitmap(source);
    } else {
      objectUrl = URL.createObjectURL(source);
      const image = new Image();
      image.decoding = "async";
      image.src = objectUrl;
      if (typeof image.decode === "function") await image.decode();
      else await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error("No se pudo decodificar la insignia."));
      });
      bitmap = image;
    }

    const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const pngCanvas = document.createElement("canvas");
    pngCanvas.width = width;
    pngCanvas.height = height;
    const pngContext = pngCanvas.getContext("2d");
    if (!pngContext) return null;
    pngContext.clearRect(0, 0, width, height);
    pngContext.drawImage(bitmap, 0, 0, width, height);
    const png = await new Promise((resolve) => pngCanvas.toBlob(resolve, "image/png"));
    if (!png) return null;

    const jpegCanvas = document.createElement("canvas");
    jpegCanvas.width = width;
    jpegCanvas.height = height;
    const jpegContext = jpegCanvas.getContext("2d", { alpha: false });
    if (!jpegContext) return null;
    jpegContext.fillStyle = "#FFFFFF";
    jpegContext.fillRect(0, 0, width, height);
    jpegContext.drawImage(bitmap, 0, 0, width, height);
    const jpeg = await new Promise((resolve) => jpegCanvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!jpeg) return null;
    return {
      xlsx: new Uint8Array(await png.arrayBuffer()),
      pdf: new Uint8Array(await jpeg.arrayBuffer()),
    };
  } catch {
    // Si el recurso no está disponible, los informes conservan el wordmark de respaldo P.P.S.
    return null;
  } finally {
    bitmap?.close?.();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export function downloadBytes(filename, bytes, mime) {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function exportReport(kind, format, input) {
  if (!LOADERS[kind] || !MIME[format]) throw new Error("Tipo de exportación no válido.");
  const builders = await LOADERS[kind]();
  const generatedAt = new Date();
  const logoFormats = await loadLogo();
  const logo = logoFormats?.[format] || null;
  const bytes = await builders[format]({ ...input, logo, generatedAt });
  const filename = exportFileName(kind, format, generatedAt);
  downloadBytes(filename, bytes, MIME[format]);
  return { filename, bytes };
}
