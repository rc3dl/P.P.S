// Gráficos nativos de Excel (DrawingML). Siempre incluyen valores en caché
// para que se vean incluso en Vista protegida o en visores que no recalculan.
import { XML_HEADER, NS, esc } from "./xml.js";
import { BRAND, FONT } from "./theme.js";

const fill = (color) => `<a:solidFill><a:srgbClr val="${color}"/></a:solidFill>`;
const noLine = "<a:ln><a:noFill/></a:ln>";

function textProps({ size = 9, color = BRAND.muted, bold = false } = {}) {
  return `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${size * 100}" b="${bold ? 1 : 0}">${fill(color)}<a:latin typeface="${FONT}"/></a:defRPr></a:pPr><a:endParaRPr lang="es-ES"/></a:p></c:txPr>`;
}

function titleXml(text) {
  const run = `sz="1200" b="1"`;
  return `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr ${run}>${fill(BRAND.navy)}</a:defRPr></a:pPr><a:r><a:rPr lang="es-ES" ${run}>${fill(BRAND.navy)}<a:latin typeface="${FONT}"/></a:rPr><a:t>${esc(text)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>`;
}

function strCache(values) {
  return `<c:ptCount val="${values.length}"/>` + values.map((v, i) => `<c:pt idx="${i}"><c:v>${esc(v)}</c:v></c:pt>`).join("");
}

function numCache(values) {
  return `<c:formatCode>General</c:formatCode><c:ptCount val="${values.length}"/>` +
    values.map((v, i) => (Number.isFinite(v) ? `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>` : "")).join("");
}

function labelsXml({ color, position, percent = false, format = "#,##0" }) {
  return `<c:dLbls><c:numFmt formatCode="${format};;;" sourceLinked="0"/><c:spPr><a:noFill/>${noLine}</c:spPr>${textProps({ size: 9, color, bold: true })}` +
    (position ? `<c:dLblPos val="${position}"/>` : "") +
    `<c:showLegendKey val="0"/><c:showVal val="${percent ? 0 : 1}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="${percent ? 1 : 0}"/><c:showBubbleSize val="0"/></c:dLbls>`;
}

function seriesXml(spec, series, index) {
  const doughnut = spec.type === "doughnut";
  let xml = `<c:ser><c:idx val="${index}"/><c:order val="${index}"/><c:tx><c:v>${esc(series.name)}</c:v></c:tx>`;
  if (doughnut) {
    xml += `<c:spPr><a:ln w="28575">${fill(BRAND.white)}</a:ln></c:spPr>`;
    xml += series.colors.map((color, i) => `<c:dPt><c:idx val="${i}"/><c:bubble3D val="0"/><c:spPr>${fill(color)}<a:ln w="28575">${fill(BRAND.white)}</a:ln></c:spPr></c:dPt>`).join("");
    xml += labelsXml({ color: BRAND.white });
  } else {
    xml += `<c:spPr>${fill(series.color)}${noLine}</c:spPr><c:invertIfNegative val="0"/>`;
    if (spec.labels !== false) {
      const format = spec.valueFormat === "pct" ? "0%" : "#,##0";
      xml += labelsXml(spec.stacked
        ? { color: series.labelColor || BRAND.white, position: "ctr", format }
        : { color: BRAND.navy, position: "outEnd", format });
    }
  }
  xml += `<c:cat><c:strRef><c:f>${esc(spec.categories.ref)}</c:f><c:strCache>${strCache(spec.categories.values)}</c:strCache></c:strRef></c:cat>`;
  xml += `<c:val><c:numRef><c:f>${esc(series.ref)}</c:f><c:numCache>${numCache(series.values)}</c:numCache></c:numRef></c:val>`;
  return xml + "</c:ser>";
}

function axesXml(spec) {
  const horizontal = spec.type === "bar";
  const axisLine = `<c:spPr><a:ln w="9525">${fill("D5D4CF")}</a:ln></c:spPr>`;
  const category = `<c:catAx><c:axId val="501"/><c:scaling><c:orientation val="${horizontal ? "maxMin" : "minMax"}"/></c:scaling><c:delete val="0"/><c:axPos val="${horizontal ? "l" : "b"}"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>${axisLine}${textProps({ color: BRAND.navy })}<c:crossAx val="502"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`;
  const grid = horizontal ? "" : `<c:majorGridlines><c:spPr><a:ln w="6350">${fill(BRAND.line)}</a:ln></c:spPr></c:majorGridlines>`;
  const value = `<c:valAx><c:axId val="502"/><c:scaling><c:orientation val="minMax"/>${spec.valueFormat === "pct" ? '<c:max val="1"/>' : ""}<c:min val="0"/></c:scaling><c:delete val="${horizontal ? 1 : 0}"/><c:axPos val="${horizontal ? "t" : "l"}"/>${grid}<c:numFmt formatCode="${spec.valueFormat === "pct" ? "0%" : "#,##0"}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr>${noLine}</c:spPr>${textProps()}<c:crossAx val="501"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>`;
  return category + value;
}

export function chartXml(spec) {
  const series = spec.series.map((item, index) => seriesXml(spec, item, index)).join("");
  let plot;
  if (spec.type === "doughnut") {
    plot = `<c:doughnutChart><c:varyColors val="1"/>${series}<c:firstSliceAng val="0"/><c:holeSize val="${spec.holeSize || 62}"/></c:doughnutChart>`;
  } else {
    plot = `<c:barChart><c:barDir val="${spec.type === "bar" ? "bar" : "col"}"/><c:grouping val="${spec.stacked ? "stacked" : "clustered"}"/><c:varyColors val="0"/>${series}` +
      `<c:gapWidth val="${spec.gap ?? 55}"/>${spec.stacked ? '<c:overlap val="100"/>' : ""}<c:axId val="501"/><c:axId val="502"/></c:barChart>` + axesXml(spec);
  }
  const showLegend = spec.legend ?? (spec.type === "doughnut" || spec.series.length > 1);
  return XML_HEADER +
    `<c:chartSpace xmlns:c="${NS.c}" xmlns:a="${NS.a}" xmlns:r="${NS.rel}"><c:date1904 val="0"/><c:lang val="es-ES"/><c:roundedCorners val="0"/>` +
    `<c:chart>${titleXml(spec.title)}<c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}<c:spPr><a:noFill/>${noLine}</c:spPr></c:plotArea>` +
    (showLegend ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/>${textProps({ color: BRAND.navy })}</c:legend>` : "") +
    '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>' +
    `<c:spPr>${fill(BRAND.white)}<a:ln w="9525">${fill(BRAND.line)}</a:ln></c:spPr>${textProps()}</c:chartSpace>`;
}
