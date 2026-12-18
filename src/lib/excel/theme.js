import { XML_HEADER, NS, esc } from "./xml.js";

// Paleta de P.P.S. (la misma del panel administrativo).
export const BRAND = Object.freeze({
  // Marino profundo + oro satinado; las hojas de datos permanecen claras para facilitar la lectura.
  navy: "11172F", blue: "263451", blueStrong: "1A2440", bluePale: "F0F1F3", blueSoft: "C9CFD9",
  gold: "C79A3B", goldPale: "F7F0DE", white: "FFFFFF", bg: "F5F4F0", muted: "747783",
  line: "E3E2DE", green: "4D7564", greenPale: "E7F0EB", red: "A45656", redPale: "F4E9E7",
  amber: "87621E", amberPale: "F6EEDC", lilac: "778196",
});

export const FONT = "Arial";

// Los segmentadores y estilos de tabla integrados toman estos colores de acento.
export function themeXml() {
  const colors = [
    ["dk2", BRAND.navy], ["lt2", BRAND.bg], ["accent1", BRAND.blue], ["accent2", BRAND.gold],
    ["accent3", BRAND.green], ["accent4", BRAND.red], ["accent5", BRAND.lilac], ["accent6", BRAND.muted],
    ["hlink", BRAND.blue], ["folHlink", BRAND.lilac],
  ].map(([tag, value]) => `<a:${tag}><a:srgbClr val="${value}"/></a:${tag}>`).join("");
  const font = (tag) => `<a:${tag}><a:latin typeface="${FONT}"/><a:ea typeface=""/><a:cs typeface=""/></a:${tag}>`;
  const solid = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const line = (w) => `<a:ln w="${w}" cap="flat" cmpd="sng" algn="ctr">${solid}<a:prstDash val="solid"/></a:ln>`;
  const effect = "<a:effectStyle><a:effectLst/></a:effectStyle>";
  return XML_HEADER +
    `<a:theme xmlns:a="${NS.a}" name="PPS 2027"><a:themeElements>` +
    `<a:clrScheme name="PPS"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>${colors}</a:clrScheme>` +
    `<a:fontScheme name="PPS">${font("majorFont")}${font("minorFont")}</a:fontScheme>` +
    `<a:fmtScheme name="PPS"><a:fillStyleLst>${solid.repeat(3)}</a:fillStyleLst>` +
    `<a:lnStyleLst>${line(6350)}${line(12700)}${line(19050)}</a:lnStyleLst>` +
    `<a:effectStyleLst>${effect.repeat(3)}</a:effectStyleLst>` +
    `<a:bgFillStyleLst>${solid.repeat(3)}</a:bgFillStyleLst></a:fmtScheme>` +
    "</a:themeElements></a:theme>";
}

const argb = (hex) => "FF" + hex;

function fontXml({ size = 10, bold = false, italic = false, underline = false, color = BRAND.navy } = {}) {
  return `<font>${bold ? "<b/>" : ""}${italic ? "<i/>" : ""}${underline ? "<u/>" : ""}<sz val="${size}"/><color rgb="${argb(color)}"/><name val="${FONT}"/><family val="2"/></font>`;
}

function fillXml(color) {
  return `<fill><patternFill patternType="solid"><fgColor rgb="${argb(color)}"/><bgColor indexed="64"/></patternFill></fill>`;
}

function borderXml(border = {}) {
  const side = (name) => {
    const spec = border[name];
    return spec ? `<${name} style="${spec.style || "thin"}"><color rgb="${argb(spec.color)}"/></${name}>` : `<${name}/>`;
  };
  return `<border>${side("left")}${side("right")}${side("top")}${side("bottom")}<diagonal/></border>`;
}

// Registro de estilos: cada combinación distinta se escribe una sola vez.
export class Styles {
  constructor() {
    this.fonts = [fontXml()];
    this.fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    this.borders = [borderXml()];
    this.xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    this.dxfs = [];
    this.formats = new Map();
    this.cache = new Map();
  }

  index(list, xml) {
    const at = list.indexOf(xml);
    return at >= 0 ? at : list.push(xml) - 1;
  }

  formatId(code) {
    if (!code) return 0;
    const builtIn = { General: 0, "0": 1, "0.00": 2, "#,##0": 3, "0%": 9, "0.00%": 10, "@": 49 };
    if (builtIn[code] !== undefined) return builtIn[code];
    if (!this.formats.has(code)) this.formats.set(code, 164 + this.formats.size);
    return this.formats.get(code);
  }

  id(style) {
    if (!style || !Object.keys(style).length) return 0;
    const key = JSON.stringify(style);
    if (this.cache.has(key)) return this.cache.get(key);
    const numFmtId = this.formatId(style.numFmt);
    const fontId = this.index(this.fonts, fontXml(style.font));
    const fillId = style.fill ? this.index(this.fills, fillXml(style.fill)) : 0;
    const borderId = style.border ? this.index(this.borders, borderXml(style.border)) : 0;
    const a = style.align || {};
    const alignment = `<alignment vertical="${a.v || "center"}"${a.h ? ` horizontal="${a.h}"` : ""}${a.wrap ? ' wrapText="1"' : ""}${a.indent ? ` indent="${a.indent}"` : ""}/>`;
    const xf = `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"${style.quotePrefix ? ' quotePrefix="1"' : ""}>${alignment}</xf>`;
    const result = this.index(this.xfs, xf);
    this.cache.set(key, result);
    return result;
  }

  dxf({ color, fill, bold }) {
    const xml = `<dxf><font>${bold ? "<b/>" : ""}<color rgb="${argb(color)}"/></font><fill><patternFill patternType="solid"><bgColor rgb="${argb(fill)}"/></patternFill></fill></dxf>`;
    return this.index(this.dxfs, xml);
  }

  xml() {
    const list = (tag, items) => `<${tag} count="${items.length}">${items.join("")}</${tag}>`;
    const formats = [...this.formats].map(([code, id]) => `<numFmt numFmtId="${id}" formatCode="${esc(code)}"/>`);
    return XML_HEADER + `<styleSheet xmlns="${NS.main}">` +
      (formats.length ? list("numFmts", formats) : "") +
      list("fonts", this.fonts) + list("fills", this.fills) + list("borders", this.borders) +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      list("cellXfs", this.xfs) +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      list("dxfs", this.dxfs) +
      '<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>' +
      "</styleSheet>";
  }
}
