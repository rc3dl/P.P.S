// Escritor OOXML (.xlsx) a medida: tablas de Excel, segmentadores, gráficos,
// formato condicional e imágenes, sin dependencias externas.
import { XML_HEADER, NS, esc, cellText, colName, parseRef, parseRange, cellRef } from "./xml.js";
import { Styles, themeXml } from "./theme.js";
import { chartXml } from "./chart.js";
import { zip } from "./zip.js";

const EMU = 9525;
const colPixels = (width) => Math.round(width * 7 + 5);
const rowPixels = (points) => Math.round((points * 4) / 3);
const FORMULA_START = /^\s*[=+\-@]/;
const PANAMA_OFFSET_MS = 5 * 3600 * 1000; // Panamá no usa horario de verano (UTC-5).

// Fecha de Excel (serie) expresada en hora de Panamá.
export function toSerial(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return (date.getTime() - PANAMA_OFFSET_MS) / 86400000 + 25569;
}

const sheetRef = (name) => "'" + name.replace(/'/g, "''") + "'";
const partRel = (id, type, target, external = false) =>
  `<Relationship Id="${id}" Type="${type}" Target="${esc(target)}"${external ? ' TargetMode="External"' : ""}/>`;
const REL = (name) => "http://schemas.openxmlformats.org/officeDocument/2006/relationships/" + name;
const MS_REL = (name) => "http://schemas.microsoft.com/office/2007/relationships/" + name;

class Sheet {
  constructor(workbook, name, options = {}) {
    if (!name || name.length > 31 || /[\\/?*[\]:]/.test(name)) throw new Error("Nombre de hoja no válido: " + name);
    this.workbook = workbook;
    this.name = name;
    this.options = { gridLines: true, zoom: 100, ...options };
    this.cells = new Map();
    this.columns = new Map();
    this.rows = new Map();
    this.merges = [];
    this.tables = [];
    this.slicers = [];
    this.charts = [];
    this.images = [];
    this.conditionals = [];
    this.links = [];
  }

  // ---- Estructura -------------------------------------------------------
  column(index, width, { hidden = false } = {}) { this.columns.set(index, { width, hidden }); return this; }
  row(index, height) { this.rows.set(index, height); return this; }
  columnWidth(index) { return this.columns.get(index)?.width ?? 8.43; }
  rowHeight(index) { return this.rows.get(index) ?? 15; }

  key(row, col) { return row * 16384 + col; }

  set(ref, value, style) {
    const { col, row } = parseRef(ref);
    return this.setAt(col, row, value, style);
  }

  setAt(col, row, value, style) {
    const key = this.key(row, col);
    const previous = this.cells.get(key);
    this.cells.set(key, { col, row, value: value === undefined ? previous?.value ?? null : value, style: { ...previous?.style, ...style } });
    return this;
  }

  // Aplica un estilo a un rango sin tocar los valores (fondos, bordes).
  paint(range, style) {
    const { from, to } = parseRange(range);
    for (let row = from.row; row <= to.row; row += 1) {
      for (let col = from.col; col <= to.col; col += 1) {
        const previous = this.cells.get(this.key(row, col));
        this.setAt(col, row, previous?.value ?? null, style);
      }
    }
    return this;
  }

  merge(range, value, style) {
    const { from, to } = parseRange(range);
    this.setAt(from.col, from.row, value, style);
    if (style) this.paint(range, style);
    this.merges.push(range);
    return this;
  }

  hyperlink(ref, url, tooltip) {
    if (/^https?:\/\//i.test(url)) this.links.push({ ref, url, tooltip });
    return this;
  }

  // Vínculo interno a otra hoja del libro (navegación).
  jump(ref, sheetName, tooltip) {
    this.links.push({ ref, location: `${sheetRef(sheetName)}!A1`, tooltip: tooltip || `Ir a ${sheetName}` });
    return this;
  }

  // ---- Objetos --------------------------------------------------------------
  // Tabla de Excel con encabezado en `at`, columnas tipadas y fórmulas por fila.
  addTable({ name, at = "A1", columns, rows, style = "TableStyleMedium2", headerStyle, headerHeight = 26 }) {
    const start = parseRef(at);
    const safeRows = rows.length ? rows : [columns.map((c) => (!c.formula ? null : c.header === "Visible" ? 0 : c.header.startsWith("Orden") ? -1 : ""))];
    columns.forEach((column, index) => {
      this.setAt(start.col + index, start.row, column.header, typeof headerStyle === "function" ? headerStyle(column) : headerStyle);
      if (column.width) this.column(start.col + index, column.width, { hidden: column.hidden });
      else if (column.hidden) this.column(start.col + index, 8.43, { hidden: true });
    });
    this.row(start.row, headerHeight);
    safeRows.forEach((values, rowIndex) => {
      columns.forEach((column, index) => {
        const value = values[index];
        const cell = column.formula ? { f: column.formula, v: value } : value;
        this.setAt(start.col + index, start.row + 1 + rowIndex, cell, column.style);
      });
    });
    const table = {
      name, style, columns,
      ref: `${cellRef(start.col, start.row)}:${cellRef(start.col + columns.length - 1, start.row + safeRows.length)}`,
      first: start, rowCount: safeRows.length,
    };
    this.tables.push(table);
    return table;
  }

  // Segmentador de tabla (Excel 2013+). `anchor` es un rango de celdas, p. ej. "B12:J18".
  addSlicer({ table, column, caption, columns = 1, anchor, style = "SlicerStyleLight1" }) {
    this.slicers.push({ table, column, caption: caption || column, columns, anchor, style });
  }

  addChart(spec, anchor) { this.charts.push({ spec, anchor }); }

  addImage({ bytes, extension = "jpeg", description = "", shape = "rect" }, ref, widthPx, heightPx, offsetPx = [0, 0]) {
    this.images.push({ bytes, extension, description, shape, ref, widthPx, heightPx, offsetPx });
  }

  addConditional(range, rules) { this.conditionals.push({ range, rules }); }

  // ---- Medidas ----------------------------------------------------------------
  xPixels(col) { let x = 0; for (let c = 1; c < col; c += 1) x += this.columns.get(c)?.hidden ? 0 : colPixels(this.columnWidth(c)); return x; }
  yPixels(row) { let y = 0; for (let r = 1; r < row; r += 1) y += rowPixels(this.rowHeight(r)); return y; }
  // ---- XML ---------------------------------------------------------------------
  anchorXml(range) {
    const { from, to } = parseRange(range);
    const point = (col, row) => `<xdr:col>${col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>0</xdr:rowOff>`;
    return `<xdr:from>${point(from.col - 1, from.row - 1)}</xdr:from><xdr:to>${point(to.col, to.row)}</xdr:to>`;
  }

  rect(range) {
    const { from, to } = parseRange(range);
    const x = this.xPixels(from.col), y = this.yPixels(from.row);
    return { x: x * EMU, y: y * EMU, cx: (this.xPixels(to.col + 1) - x) * EMU, cy: (this.yPixels(to.row + 1) - y) * EMU };
  }

  cellXml(cell) {
    const styles = this.workbook.styles;
    const { value } = cell;
    const style = { ...cell.style };
    const ref = cellRef(cell.col, cell.row);
    const isFormula = value !== null && typeof value === "object" && !(value instanceof Date) && "f" in value;
    const raw = isFormula ? value.v : value;
    if (typeof raw === "string" && FORMULA_START.test(raw) && !isFormula) style.quotePrefix = true;
    const s = styles.id(style);
    const attr = s ? ` s="${s}"` : "";
    const cached = raw instanceof Date ? toSerial(raw) : raw;
    let body = "";
    let type = "";
    if (cached === null || cached === undefined || cached === "") {
      if (!isFormula) return `<c r="${ref}"${attr}/>`;
      type = ' t="str"';
      body = "<v></v>";
    } else if (typeof cached === "number") {
      body = Number.isFinite(cached) ? `<v>${cached}</v>` : "";
    } else if (typeof cached === "boolean") {
      type = ' t="b"';
      body = `<v>${cached ? 1 : 0}</v>`;
    } else if (isFormula) {
      type = ' t="str"';
      body = `<v>${esc(cellText(cached))}</v>`;
    } else {
      type = ' t="s"';
      body = `<v>${this.workbook.strings.add(cellText(cached))}</v>`;
    }
    return `<c r="${ref}"${attr}${type}>${isFormula ? `<f>${esc(value.f)}</f>` : ""}${body}</c>`;
  }

  sheetXml(index, ids) {
    const opts = this.options;
    const maxCol = Math.max(1, ...[...this.cells.values()].map((c) => c.col));
    const maxRow = Math.max(1, ...[...this.cells.values()].map((c) => c.row));
    let xml = XML_HEADER + `<worksheet xmlns="${NS.main}" xmlns:r="${NS.rel}">`;
    xml += `<sheetPr>${opts.tabColor ? `<tabColor rgb="FF${opts.tabColor}"/>` : ""}<pageSetUpPr fitToPage="1"/></sheetPr>`;
    xml += `<dimension ref="A1:${cellRef(maxCol, maxRow)}"/>`;

    let pane = "";
    const freeze = opts.freeze;
    if (freeze) {
      const topLeft = cellRef((freeze.cols || 0) + 1, (freeze.rows || 0) + 1);
      const active = freeze.cols && freeze.rows ? "bottomRight" : freeze.rows ? "bottomLeft" : "topRight";
      pane = `<pane${freeze.cols ? ` xSplit="${freeze.cols}"` : ""}${freeze.rows ? ` ySplit="${freeze.rows}"` : ""} topLeftCell="${topLeft}" activePane="${active}" state="frozen"/>` +
        (freeze.cols && freeze.rows ? '<selection pane="topRight"/><selection pane="bottomLeft"/>' : "") +
        `<selection pane="${active}" activeCell="${topLeft}" sqref="${topLeft}"/>`;
    } else {
      pane = '<selection activeCell="A1" sqref="A1"/>';
    }
    xml += `<sheetViews><sheetView${opts.gridLines ? "" : ' showGridLines="0"'}${index === 0 ? ' tabSelected="1"' : ""} zoomScale="${opts.zoom}" zoomScaleNormal="${opts.zoom}" workbookViewId="0">${pane}</sheetView></sheetViews>`;
    xml += '<sheetFormatPr defaultRowHeight="15"/>';
    if (this.columns.size) {
      xml += "<cols>" + [...this.columns].sort((a, b) => a[0] - b[0])
        .map(([col, { width, hidden }]) => `<col min="${col}" max="${col}" width="${width}" customWidth="1"${hidden ? ' hidden="1"' : ""}/>`).join("") + "</cols>";
    }

    const byRow = new Map();
    for (const cell of this.cells.values()) {
      if (!byRow.has(cell.row)) byRow.set(cell.row, []);
      byRow.get(cell.row).push(cell);
    }
    for (const row of this.rows.keys()) if (!byRow.has(row)) byRow.set(row, []);
    xml += "<sheetData>";
    for (const [row, cells] of [...byRow].sort((a, b) => a[0] - b[0])) {
      const height = this.rows.get(row);
      xml += `<row r="${row}"${height ? ` ht="${height}" customHeight="1"` : ""}>` +
        cells.sort((a, b) => a.col - b.col).map((cell) => this.cellXml(cell)).join("") + "</row>";
    }
    xml += "</sheetData>";

    if (this.merges.length) xml += `<mergeCells count="${this.merges.length}">${this.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>`;

    let priority = 1;
    for (const { range, rules } of this.conditionals) {
      xml += `<conditionalFormatting sqref="${range}">` + rules.map((rule) => {
        if (rule.type === "dataBar") {
          return `<cfRule type="dataBar" priority="${priority++}"><dataBar><cfvo type="num" val="0"/><cfvo type="${rule.max === undefined ? "max" : "num"}"${rule.max === undefined ? "" : ` val="${rule.max}"`}/><color rgb="FF${rule.color}"/></dataBar></cfRule>`;
        }
        const dxf = this.workbook.styles.dxf(rule);
        return `<cfRule type="cellIs" dxfId="${dxf}" priority="${priority++}" operator="equal"><formula>"${esc(rule.value).replace(/&quot;/g, '""')}"</formula></cfRule>`;
      }).join("") + "</conditionalFormatting>";
    }

    if (this.links.length) {
      xml += "<hyperlinks>" + this.links.map((link) =>
        `<hyperlink ref="${link.ref}"${link.location ? ` location="${esc(link.location)}"` : ` r:id="${link.rid}"`}${link.tooltip ? ` tooltip="${esc(link.tooltip)}"` : ""}/>`).join("") + "</hyperlinks>";
    }

    xml += '<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/>';
    xml += `<pageSetup paperSize="1" orientation="${opts.landscape === false ? "portrait" : "landscape"}" fitToWidth="1" fitToHeight="${opts.fitHeight ?? 0}"/>`;
    xml += `<headerFooter><oddFooter>&amp;L&amp;8${esc(this.workbook.footer)}&amp;R&amp;8Página &amp;P de &amp;N</oddFooter></headerFooter>`;
    if (ids.drawing) xml += `<drawing r:id="${ids.drawing}"/>`;
    if (this.tables.length) xml += `<tableParts count="${this.tables.length}">${ids.tables.map((id) => `<tablePart r:id="${id}"/>`).join("")}</tableParts>`;
    if (ids.slicer) {
      xml += `<extLst><ext uri="{3A4CF648-6AED-40f4-86FF-DC5316D8AED3}" xmlns:x15="${NS.x15}"><x14:slicerList xmlns:x14="${NS.x14}"><x14:slicer r:id="${ids.slicer}"/></x14:slicerList></ext></extLst>`;
    }
    return xml + "</worksheet>";
  }
}

class SharedStrings {
  constructor() { this.map = new Map(); this.count = 0; }
  add(text) {
    this.count += 1;
    if (!this.map.has(text)) this.map.set(text, this.map.size);
    return this.map.get(text);
  }
  xml() {
    const items = [...this.map.keys()].map((text) => `<si><t xml:space="preserve">${esc(text)}</t></si>`).join("");
    return XML_HEADER + `<sst xmlns="${NS.main}" count="${this.count}" uniqueCount="${this.map.size}">${items}</sst>`;
  }
}

export class Workbook {
  constructor({ title = "", subject = "", author = "P.P.S. · Promoción 2027", footer = "P.P.S. · Promoción 2027" } = {}) {
    this.meta = { title, subject, author };
    this.footer = footer;
    this.sheets = [];
    this.styles = new Styles();
    this.strings = new SharedStrings();
  }

  addSheet(name, options) {
    if (this.sheets.some((sheet) => sheet.name.toLowerCase() === name.toLowerCase())) throw new Error("Hoja duplicada: " + name);
    const sheet = new Sheet(this, name, options);
    this.sheets.push(sheet);
    return sheet;
  }

  async toBytes() {
    const parts = [];
    const add = (name, data) => parts.push({ name, data });
    const overrides = [];
    const defaults = new Set();
    const override = (part, type) => overrides.push(`<Override PartName="/${part}" ContentType="${type}"/>`);
    const workbookRels = [];
    const definedNames = [];
    const slicerCacheRels = [];
    const slicerCacheNames = new Set();

    // Identificadores globales de tablas.
    let tableId = 0;
    const tableIds = new Map();
    for (const sheet of this.sheets) for (const table of sheet.tables) tableIds.set(table.name, { id: (tableId += 1), table });

    let chartCount = 0, drawingCount = 0, slicerPartCount = 0, cacheCount = 0, imageCount = 0, tableCount = 0;
    const mediaByBytes = new Map();

    this.sheets.forEach((sheet, index) => {
      const number = index + 1;
      const sheetRels = [];
      const ids = { links: [], tables: [] };
      const nextRel = () => "rId" + (sheetRels.length + 1);

      sheet.links.filter((link) => link.url).forEach((link) => { link.rid = nextRel(); sheetRels.push(partRel(link.rid, REL("hyperlink"), link.url, true)); });

      const hasDrawing = sheet.charts.length || sheet.images.length || sheet.slicers.length;
      if (hasDrawing) {
        drawingCount += 1;
        ids.drawing = nextRel();
        sheetRels.push(partRel(ids.drawing, REL("drawing"), `../drawings/drawing${drawingCount}.xml`));
        const drawingRels = [];
        let shapeId = 1;
        let anchors = "";

        for (const { spec, anchor } of sheet.charts) {
          chartCount += 1;
          shapeId += 1;
          add(`xl/charts/chart${chartCount}.xml`, chartXml(spec));
          override(`xl/charts/chart${chartCount}.xml`, "application/vnd.openxmlformats-officedocument.drawingml.chart+xml");
          const rid = "rId" + (drawingRels.length + 1);
          drawingRels.push(partRel(rid, REL("chart"), `../charts/chart${chartCount}.xml`));
          anchors += `<xdr:twoCellAnchor editAs="absolute">${sheet.anchorXml(anchor)}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${shapeId}" name="${esc(spec.title)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${NS.c}"><c:chart xmlns:c="${NS.c}" r:id="${rid}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`;
        }

        for (const image of sheet.images) {
          imageCount += 1;
          shapeId += 1;
          // La misma insignia aparece en todas las hojas: se guarda una sola vez en xl/media.
          let mediaName = mediaByBytes.get(image.bytes);
          if (!mediaName) {
            mediaName = `image${mediaByBytes.size + 1}.${image.extension}`;
            mediaByBytes.set(image.bytes, mediaName);
            add(`xl/media/${mediaName}`, image.bytes);
          }
          defaults.add(image.extension);
          const rid = "rId" + (drawingRels.length + 1);
          drawingRels.push(partRel(rid, REL("image"), `../media/${mediaName}`));
          const at = parseRef(image.ref);
          const cx = image.widthPx * EMU, cy = image.heightPx * EMU;
          anchors += `<xdr:oneCellAnchor><xdr:from><xdr:col>${at.col - 1}</xdr:col><xdr:colOff>${image.offsetPx[0] * EMU}</xdr:colOff><xdr:row>${at.row - 1}</xdr:row><xdr:rowOff>${image.offsetPx[1] * EMU}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${shapeId}" name="Logo ${imageCount}" descr="${esc(image.description)}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="${image.shape}"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
        }

        if (sheet.slicers.length) {
          slicerPartCount += 1;
          ids.slicer = nextRel();
          sheetRels.push(partRel(ids.slicer, MS_REL("slicer"), `../slicers/slicer${slicerPartCount}.xml`));
          const names = new Set();
          let slicers = "";
          for (const def of sheet.slicers) {
            const source = tableIds.get(def.table);
            const columnIndex = source?.table.columns.findIndex((c) => c.header === def.column);
            if (!source || columnIndex < 0) throw new Error(`Segmentador sin origen: ${def.table}[${def.column}]`);
            cacheCount += 1;
            shapeId += 1;
            let cacheName = "Slicer_" + def.column.replace(/[^\p{L}\p{N}_.]/gu, "_");
            while (slicerCacheNames.has(cacheName)) cacheName += "1";
            slicerCacheNames.add(cacheName);
            let slicerName = def.caption;
            while (names.has(slicerName)) slicerName += " ";
            names.add(slicerName);

            add(`xl/slicerCaches/slicerCache${cacheCount}.xml`, XML_HEADER +
              `<slicerCacheDefinition xmlns="${NS.x14}" xmlns:x="${NS.main}" name="${cacheName}" sourceName="${esc(def.column)}"><extLst><x:ext uri="{2F2917AC-EB37-4324-AD4E-5DD8C200BD13}" xmlns:x15="${NS.x15}"><x15:tableSlicerCache tableId="${source.id}" column="${columnIndex + 1}"/></x:ext></extLst></slicerCacheDefinition>`);
            override(`xl/slicerCaches/slicerCache${cacheCount}.xml`, "application/vnd.ms-excel.slicerCache+xml");
            const cacheRid = "rId" + (this.sheets.length + 3 + slicerCacheRels.length + 1);
            slicerCacheRels.push({ rid: cacheRid, target: `slicerCaches/slicerCache${cacheCount}.xml` });
            definedNames.push({ name: cacheName, text: "#N/A" });

            slicers += `<slicer name="${esc(slicerName)}" cache="${cacheName}" caption="${esc(def.caption)}" columnCount="${def.columns}" style="${def.style}" rowHeight="241300"/>`;
            const box = sheet.rect(def.anchor);
            anchors += `<xdr:twoCellAnchor editAs="absolute">${sheet.anchorXml(def.anchor)}<mc:AlternateContent xmlns:mc="${NS.mc}"><mc:Choice xmlns:sle15="${NS.sle15}" Requires="sle15"><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${shapeId}" name="${esc(slicerName)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${NS.sle}"><sle:slicer xmlns:sle="${NS.sle}" name="${esc(slicerName)}"/></a:graphicData></a:graphic></xdr:graphicFrame></mc:Choice><mc:Fallback><xdr:sp macro="" textlink=""><xdr:nvSpPr><xdr:cNvPr id="${shapeId}" name="${esc(slicerName)} (segmentador)"/><xdr:cNvSpPr><a:spLocks noTextEdit="1"/></xdr:cNvSpPr></xdr:nvSpPr><xdr:spPr><a:xfrm><a:off x="${box.x}" y="${box.y}"/><a:ext cx="${box.cx}" cy="${box.cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="D5D4CF"/></a:solidFill></a:ln></xdr:spPr><xdr:txBody><a:bodyPr vertOverflow="clip" horzOverflow="clip"/><a:lstStyle/><a:p><a:r><a:rPr lang="es-ES" sz="1000"/><a:t>Segmentador "${esc(def.caption)}": requiere Excel 2013 o superior para escritorio.</a:t></a:r></a:p></xdr:txBody></xdr:sp></mc:Fallback></mc:AlternateContent><xdr:clientData/></xdr:twoCellAnchor>`;
          }
          add(`xl/slicers/slicer${slicerPartCount}.xml`, XML_HEADER + `<slicers xmlns="${NS.x14}">${slicers}</slicers>`);
          override(`xl/slicers/slicer${slicerPartCount}.xml`, "application/vnd.ms-excel.slicer+xml");
        }

        add(`xl/drawings/drawing${drawingCount}.xml`, XML_HEADER + `<xdr:wsDr xmlns:xdr="${NS.xdr}" xmlns:a="${NS.a}" xmlns:r="${NS.rel}">${anchors}</xdr:wsDr>`);
        add(`xl/drawings/_rels/drawing${drawingCount}.xml.rels`, XML_HEADER + `<Relationships xmlns="${NS.pkgRel}">${drawingRels.join("")}</Relationships>`);
        override(`xl/drawings/drawing${drawingCount}.xml`, "application/vnd.openxmlformats-officedocument.drawing+xml");
      }

      for (const table of sheet.tables) {
        tableCount += 1;
        const { id } = tableIds.get(table.name);
        const rid = nextRel();
        sheetRels.push(partRel(rid, REL("table"), `../tables/table${tableCount}.xml`));
        ids.tables.push(rid);
        const cols = table.columns.map((column, i) =>
          `<tableColumn id="${i + 1}" name="${esc(column.header)}">${column.formula ? `<calculatedColumnFormula>${esc(column.formula)}</calculatedColumnFormula>` : ""}</tableColumn>`).join("");
        add(`xl/tables/table${tableCount}.xml`, XML_HEADER +
          `<table xmlns="${NS.main}" id="${id}" name="${esc(table.name)}" displayName="${esc(table.name)}" ref="${table.ref}" totalsRowShown="0"><autoFilter ref="${table.ref}"/><tableColumns count="${table.columns.length}">${cols}</tableColumns><tableStyleInfo name="${table.style}" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`);
        override(`xl/tables/table${tableCount}.xml`, "application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml");
      }

      add(`xl/worksheets/sheet${number}.xml`, sheet.sheetXml(index, ids));
      if (sheetRels.length) add(`xl/worksheets/_rels/sheet${number}.xml.rels`, XML_HEADER + `<Relationships xmlns="${NS.pkgRel}">${sheetRels.join("")}</Relationships>`);
      override(`xl/worksheets/sheet${number}.xml`, "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml");
      workbookRels.push(partRel("rId" + number, REL("worksheet"), `worksheets/sheet${number}.xml`));

      if (sheet.options.printTitleRows) definedNames.push({ name: "_xlnm.Print_Titles", sheet: index, text: `${sheetRef(sheet.name)}!$${sheet.options.printTitleRows[0]}:$${sheet.options.printTitleRows[1]}` });
    });

    const n = this.sheets.length;
    workbookRels.push(partRel(`rId${n + 1}`, REL("theme"), "theme/theme1.xml"), partRel(`rId${n + 2}`, REL("styles"), "styles.xml"), partRel(`rId${n + 3}`, REL("sharedStrings"), "sharedStrings.xml"));
    for (const cache of slicerCacheRels) workbookRels.push(partRel(cache.rid, MS_REL("slicerCache"), cache.target));

    definedNames.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
    const names = definedNames.length
      ? "<definedNames>" + definedNames.map((d) => `<definedName name="${esc(d.name)}"${d.sheet !== undefined ? ` localSheetId="${d.sheet}"` : ""}>${esc(d.text)}</definedName>`).join("") + "</definedNames>" : "";
    const caches = slicerCacheRels.length
      ? `<extLst><ext uri="{46BE6895-7355-4a93-B00E-2C351335B9C9}" xmlns:x15="${NS.x15}"><x15:slicerCaches xmlns:x14="${NS.x14}">${slicerCacheRels.map((c) => `<x14:slicerCache r:id="${c.rid}"/>`).join("")}</x15:slicerCaches></ext></extLst>` : "";

    add("xl/workbook.xml", XML_HEADER + `<workbook xmlns="${NS.main}" xmlns:r="${NS.rel}"><workbookPr defaultThemeVersion="164011"/><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="16000" activeTab="0"/></bookViews><sheets>${this.sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>${names}<calcPr calcId="191029" fullCalcOnLoad="1"/>${caches}</workbook>`);
    add("xl/_rels/workbook.xml.rels", XML_HEADER + `<Relationships xmlns="${NS.pkgRel}">${workbookRels.join("")}</Relationships>`);
    add("xl/styles.xml", this.styles.xml());
    add("xl/sharedStrings.xml", this.strings.xml());
    add("xl/theme/theme1.xml", themeXml());

    const stamp = new Date().toISOString().replace(/\.\d+Z$/, "Z");
    add("docProps/core.xml", XML_HEADER + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(this.meta.title)}</dc:title><dc:subject>${esc(this.meta.subject)}</dc:subject><dc:creator>${esc(this.meta.author)}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${stamp}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${stamp}</dcterms:modified></cp:coreProperties>`);
    add("docProps/app.xml", XML_HEADER + `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>P.P.S. · Promoción 2027</Application></Properties>`);
    add("_rels/.rels", XML_HEADER + `<Relationships xmlns="${NS.pkgRel}">${partRel("rId1", REL("officeDocument"), "xl/workbook.xml")}<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>${partRel("rId3", REL("extended-properties"), "docProps/app.xml")}</Relationships>`);

    override("xl/workbook.xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml");
    override("xl/styles.xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml");
    override("xl/sharedStrings.xml", "application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml");
    override("xl/theme/theme1.xml", "application/vnd.openxmlformats-officedocument.theme+xml");
    override("docProps/core.xml", "application/vnd.openxmlformats-package.core-properties+xml");
    override("docProps/app.xml", "application/vnd.openxmlformats-officedocument.extended-properties+xml");
    const defaultTypes = [`<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`, `<Default Extension="xml" ContentType="application/xml"/>`]
      .concat([...defaults].map((ext) => `<Default Extension="${ext}" ContentType="image/${ext}"/>`));
    parts.unshift({ name: "[Content_Types].xml", data: XML_HEADER + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${defaultTypes.join("")}${overrides.join("")}</Types>` });

    // Las partes se generan después de las hojas para que styles/sharedStrings estén completos.
    const final = parts.filter((p) => p.name !== "xl/styles.xml" && p.name !== "xl/sharedStrings.xml");
    final.push({ name: "xl/styles.xml", data: this.styles.xml() }, { name: "xl/sharedStrings.xml", data: this.strings.xml() });
    return zip(final);
  }
}
