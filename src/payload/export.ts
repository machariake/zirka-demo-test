import ExcelJS from "exceljs";
import type { Endpoint, PayloadRequest } from "payload";
import { LEAD_STAGES, OPEN_STAGES } from "./fields/lead";

/**
 * Branded executive Excel (.xlsx) exports for Enquiries and Quote Requests
 * (with optional ?format=csv fallback). Admins and super admins only.
 */

type Row = Record<string, unknown>;
type ColKind = "text" | "wrap" | "date" | "currency" | "email" | "url" | "stage" | "kind";

type ColumnDef = {
  header: string;
  width: number;
  kind?: ColKind;
  value: (doc: Row) => unknown;
};

const US_TZ = "America/New_York";

// Zirka brand palette (ARGB hex without #)
const BRAND = {
  emeraldDark: "FF071E16",
  emerald: "FF0A2C1F",
  emeraldMid: "FF123D2C",
  copper: "FFB87333",
  copperLight: "FFE2AB76",
  gold: "FFF0C96B",
  ivory: "FFF8F5EE",
  white: "FFFFFFFF",
  border: "FFE2DACB",
  ink: "FF102A20",
  muted: "FF5F6B64",
};

const STAGE_STYLE: Record<string, { bg: string; fg: string }> = {
  new: { bg: "FFFEF3C7", fg: "FF92400E" },
  contacted: { bg: "FFDBEAFE", fg: "FF1E40AF" },
  open: { bg: "FFE0F2FE", fg: "FF075985" },
  proposal: { bg: "FFEDE9FE", fg: "FF5B21B6" },
  quoted: { bg: "FFEDE9FE", fg: "FF5B21B6" },
  won: { bg: "FFDCFCE7", fg: "FF166534" },
  closed: { bg: "FFF1F5F9", fg: "FF475569" },
};

const KIND_STYLE: Record<string, { bg: string; fg: string }> = {
  "Free Audit": { bg: "FFD1FAE5", fg: "FF065F46" },
  Enquiry: { bg: "FFFDEFD9", fg: "FF9C5C33" },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: BRAND.border } },
  left: { style: "thin", color: { argb: BRAND.border } },
  bottom: { style: "thin", color: { argb: BRAND.border } },
  right: { style: "thin", color: { argb: BRAND.border } },
};

const canExport = (req: PayloadRequest) => {
  const role = (req.user as { role?: string } | null)?.role;
  return role === "superadmin" || role === "admin";
};

/** Neutralizes leading formula characters in untrusted public text. */
const safeText = (value: unknown): string => {
  const raw = value == null ? "" : Array.isArray(value) ? value.join(", ") : String(value);
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
};

const csvCell = (value: unknown): string => {
  const text = safeText(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const parseDate = (value: unknown): Date | null => {
  if (typeof value !== "string" || !value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const isoDate = (value: unknown) => (typeof value === "string" && value ? value.slice(0, 10) : "");

const safeUrl = (raw: unknown): string | null => {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
};

const colLetter = (index1Based: number): string => {
  let n = index1Based;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
};

const stageLabelFor = (stages: { label: string; value: string }[], raw: unknown) =>
  stages.find((s) => s.value === raw)?.label ?? String(raw ?? "");

const attribution = (doc: Row, key: string) => (doc.attribution as Row | undefined)?.[key];

type ExportConfig = {
  collection: "submissions" | "quotes";
  filename: string;
  sheetTitle: string;
  reportHeading: string;
  stages: { label: string; value: string }[];
  columns: ColumnDef[];
};

async function buildWorkbook(cfg: ExportConfig, rows: Row[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Zirka Digital Solutions";
  wb.lastModifiedBy = "Zirka Admin Studio";
  wb.created = new Date();
  wb.modified = new Date();

  const generatedLabel = new Date().toLocaleString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: US_TZ,
  });

  // =========================================================================
  // SHEET 1: EXECUTIVE SUMMARY
  // =========================================================================
  const summary = wb.addWorksheet("Executive Summary", {
    views: [{ showGridLines: false }],
    properties: { tabColor: { argb: BRAND.copper } },
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 1 },
  });

  summary.columns = [
    { width: 24 },
    { width: 16 },
    { width: 18 },
    { width: 16 },
    { width: 20 },
    { width: 16 },
    { width: 18 },
    { width: 18 },
  ];

  // Branded banner
  summary.mergeCells("A1:H1");
  const sTitle = summary.getCell("A1");
  sTitle.value = `ZIRKA DIGITAL SOLUTIONS  —  ${cfg.reportHeading.toUpperCase()}`;
  sTitle.font = { name: "Calibri", size: 17, bold: true, color: { argb: BRAND.white } };
  sTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.emerald } };
  sTitle.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  summary.getRow(1).height = 36;

  summary.mergeCells("A2:H2");
  const sSub = summary.getCell("A2");
  sSub.value = `Atlanta, GA  ·  Generated ${generatedLabel} ET  ·  ${rows.length} ${rows.length === 1 ? "record" : "records"}`;
  sSub.font = { name: "Calibri", size: 10.5, italic: true, color: { argb: BRAND.gold } };
  sSub.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.emeraldDark } };
  sSub.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  sSub.border = { bottom: { style: "medium", color: { argb: BRAND.copper } } };
  summary.getRow(2).height = 24;
  summary.getRow(3).height = 12;

  // Locate key columns in Data sheet for live Excel formulas
  const dataSheetName = `'${cfg.sheetTitle}'`;
  const stageColIdx = cfg.columns.findIndex((c) => c.kind === "stage") + 1;
  const dealColIdx = cfg.columns.findIndex((c) => c.kind === "currency") + 1;
  const kindColIdx = cfg.columns.findIndex((c) => c.kind === "kind") + 1;
  const stageCol = colLetter(stageColIdx);
  const dealCol = colLetter(dealColIdx);
  const kindCol = kindColIdx > 0 ? colLetter(kindColIdx) : "";

  const firstDataRow = 5;
  const lastDataRow = rows.length > 0 ? firstDataRow + rows.length - 1 : firstDataRow;
  const hasData = rows.length > 0;

  const openStageSet = new Set(OPEN_STAGES[cfg.collection]);
  const newCount = rows.filter((r) => r.status === "new").length;
  const openCount = rows.filter((r) => openStageSet.has(String(r.status ?? ""))).length;
  const wonRows = rows.filter((r) => r.status === "won");
  const wonValue = wonRows.reduce((sum, r) => sum + (Number(r.dealValue) || 0), 0);

  // 4 Executive KPI Cards (Rows 4–6)
  const kpis: { rangeLabel: string; rangeVal: string; label: string; value: number | ExcelJS.CellFormulaValue; numFmt: string; accent: string; bg: string }[] = [
    {
      rangeLabel: "A4:B4",
      rangeVal: "A5:B6",
      label: "TOTAL RECORDS",
      value: rows.length,
      numFmt: "#,##0",
      accent: BRAND.emerald,
      bg: BRAND.ivory,
    },
    {
      rangeLabel: "C4:D4",
      rangeVal: "C5:D6",
      label: "NEW / UNWORKED",
      value: hasData
        ? { formula: `COUNTIF(${dataSheetName}!$${stageCol}$${firstDataRow}:$${stageCol}$${lastDataRow},"New")`, result: newCount }
        : 0,
      numFmt: "#,##0",
      accent: BRAND.copper,
      bg: "FFFEF8EE",
    },
    {
      rangeLabel: "E4:F4",
      rangeVal: "E5:F6",
      label: "OPEN PIPELINE",
      value: openCount,
      numFmt: "#,##0",
      accent: "FF1E40AF",
      bg: "FFF4F8FF",
    },
    {
      rangeLabel: "G4:H4",
      rangeVal: "G5:H6",
      label: `WON REVENUE (${wonRows.length} WON)`,
      value: hasData
        ? { formula: `SUMIF(${dataSheetName}!$${stageCol}$${firstDataRow}:$${stageCol}$${lastDataRow},"Won",${dataSheetName}!$${dealCol}$${firstDataRow}:$${dealCol}$${lastDataRow})`, result: wonValue }
        : 0,
      numFmt: '"$"#,##0',
      accent: "FF166534",
      bg: "FFF1FAF4",
    },
  ];

  summary.getRow(4).height = 20;
  summary.getRow(5).height = 22;
  summary.getRow(6).height = 16;

  for (const k of kpis) {
    summary.mergeCells(k.rangeLabel);
    summary.mergeCells(k.rangeVal);
    const topCell = summary.getCell(k.rangeLabel.split(":")[0]);
    topCell.value = k.label;
    topCell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: BRAND.muted } };
    topCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: k.bg } };
    topCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    topCell.border = {
      top: { style: "medium", color: { argb: k.accent } },
      left: { style: "thin", color: { argb: BRAND.border } },
      right: { style: "thin", color: { argb: BRAND.border } },
    };

    const valCell = summary.getCell(k.rangeVal.split(":")[0]);
    valCell.value = k.value;
    valCell.numFmt = k.numFmt;
    valCell.font = { name: "Calibri", size: 22, bold: true, color: { argb: k.accent } };
    valCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: k.bg } };
    valCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    valCell.border = {
      bottom: { style: "thin", color: { argb: BRAND.border } },
      left: { style: "thin", color: { argb: BRAND.border } },
      right: { style: "thin", color: { argb: BRAND.border } },
    };
  }

  summary.getRow(7).height = 14;

  // Stage Breakdown Table (Cols A–E)
  summary.mergeCells("A8:E8");
  const stHeading = summary.getCell("A8");
  stHeading.value = "PIPELINE BREAKDOWN BY STAGE";
  stHeading.font = { name: "Calibri", size: 11, bold: true, color: { argb: BRAND.emerald } };
  stHeading.alignment = { vertical: "middle" };
  summary.getRow(8).height = 22;

  summary.mergeCells("A9:B9");
  const stageHeaders = [
    { cell: "A9", text: "Stage", align: "left" as const },
    { cell: "C9", text: "Leads", align: "right" as const },
    { cell: "D9", text: "Share", align: "right" as const },
    { cell: "E9", text: "Deal Value (USD)", align: "right" as const },
  ];
  summary.getRow(9).height = 24;
  for (const h of stageHeaders) {
    const c = summary.getCell(h.cell);
    c.value = h.text;
    c.font = { name: "Calibri", size: 10, bold: true, color: { argb: BRAND.white } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.emeraldMid } };
    c.alignment = { vertical: "middle", horizontal: h.align, indent: h.align === "left" ? 1 : 0 };
    c.border = { bottom: { style: "medium", color: { argb: BRAND.copper } } };
  }
  summary.getCell("B9").fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.emeraldMid } };
  summary.getCell("B9").border = { bottom: { style: "medium", color: { argb: BRAND.copper } } };

  const stageStartRow = 10;
  cfg.stages.forEach((st, idx) => {
    const rNum = stageStartRow + idx;
    const rowCount = rows.filter((d) => d.status === st.value).length;
    const rowSum = rows.filter((d) => d.status === st.value).reduce((s, d) => s + (Number(d.dealValue) || 0), 0);
    const zebra = idx % 2 === 1 ? BRAND.ivory : BRAND.white;

    summary.mergeCells(`A${rNum}:B${rNum}`);
    summary.getRow(rNum).height = 22;

    const cStage = summary.getCell(`A${rNum}`);
    cStage.value = st.label;
    const badge = STAGE_STYLE[st.value];
    cStage.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: badge?.fg ?? BRAND.ink } };
    cStage.fill = { type: "pattern", pattern: "solid", fgColor: { argb: badge?.bg ?? zebra } };
    cStage.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    cStage.border = THIN_BORDER;
    summary.getCell(`B${rNum}`).border = THIN_BORDER;

    const cCnt = summary.getCell(`C${rNum}`);
    cCnt.value = hasData
      ? { formula: `COUNTIF(${dataSheetName}!$${stageCol}$${firstDataRow}:$${stageCol}$${lastDataRow},"${st.label}")`, result: rowCount }
      : 0;
    cCnt.numFmt = "#,##0";
    cCnt.font = { name: "Calibri", size: 10.5, bold: rowCount > 0, color: { argb: BRAND.ink } };
    cCnt.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
    cCnt.alignment = { vertical: "middle", horizontal: "right" };
    cCnt.border = THIN_BORDER;

    const cPct = summary.getCell(`D${rNum}`);
    const totalRowNum = stageStartRow + cfg.stages.length;
    cPct.value = hasData
      ? { formula: `IF($C$${totalRowNum}=0,0,C${rNum}/$C$${totalRowNum})`, result: rows.length ? rowCount / rows.length : 0 }
      : 0;
    cPct.numFmt = "0.0%";
    cPct.font = { name: "Calibri", size: 10.5, color: { argb: BRAND.muted } };
    cPct.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
    cPct.alignment = { vertical: "middle", horizontal: "right" };
    cPct.border = THIN_BORDER;

    const cVal = summary.getCell(`E${rNum}`);
    cVal.value = hasData
      ? { formula: `SUMIF(${dataSheetName}!$${stageCol}$${firstDataRow}:$${stageCol}$${lastDataRow},"${st.label}",${dataSheetName}!$${dealCol}$${firstDataRow}:$${dealCol}$${lastDataRow})`, result: rowSum }
      : 0;
    cVal.numFmt = '"$"#,##0';
    cVal.font = { name: "Calibri", size: 10.5, bold: rowSum > 0, color: { argb: BRAND.ink } };
    cVal.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
    cVal.alignment = { vertical: "middle", horizontal: "right" };
    cVal.border = THIN_BORDER;
  });

  const stTotRow = stageStartRow + cfg.stages.length;
  summary.mergeCells(`A${stTotRow}:B${stTotRow}`);
  summary.getRow(stTotRow).height = 24;
  const totalDealAll = rows.reduce((s, d) => s + (Number(d.dealValue) || 0), 0);

  const totCells: { addr: string; val: unknown; fmt?: string; align: "left" | "right" }[] = [
    { addr: `A${stTotRow}`, val: "Total", align: "left" },
    { addr: `C${stTotRow}`, val: { formula: `SUM(C${stageStartRow}:C${stTotRow - 1})`, result: rows.length }, fmt: "#,##0", align: "right" },
    { addr: `D${stTotRow}`, val: hasData ? 1 : 0, fmt: "0.0%", align: "right" },
    { addr: `E${stTotRow}`, val: { formula: `SUM(E${stageStartRow}:E${stTotRow - 1})`, result: totalDealAll }, fmt: '"$"#,##0', align: "right" },
  ];
  for (const tc of totCells) {
    const c = summary.getCell(tc.addr);
    c.value = tc.val as ExcelJS.CellValue;
    if (tc.fmt) c.numFmt = tc.fmt;
    c.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: BRAND.emerald } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEDE6D8" } };
    c.alignment = { vertical: "middle", horizontal: tc.align, indent: tc.align === "left" ? 1 : 0 };
    c.border = {
      top: { style: "medium", color: { argb: BRAND.copper } },
      bottom: { style: "double", color: { argb: BRAND.emerald } },
      left: { style: "thin", color: { argb: BRAND.border } },
      right: { style: "thin", color: { argb: BRAND.border } },
    };
  }
  summary.getCell(`B${stTotRow}`).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEDE6D8" } };
  summary.getCell(`B${stTotRow}`).border = {
    top: { style: "medium", color: { argb: BRAND.copper } },
    bottom: { style: "double", color: { argb: BRAND.emerald } },
  };

  // Side card (Cols G–H): Enquiry Types OR Top Plans
  summary.mergeCells("G8:H8");
  const sideTitle = summary.getCell("G8");
  sideTitle.value = cfg.collection === "submissions" ? "ENQUIRY TYPES" : "TOP PLANS REQUESTED";
  sideTitle.font = { name: "Calibri", size: 11, bold: true, color: { argb: BRAND.emerald } };
  sideTitle.alignment = { vertical: "middle" };

  const g9 = summary.getCell("G9");
  g9.value = cfg.collection === "submissions" ? "Type" : "Plan";
  g9.font = { name: "Calibri", size: 10, bold: true, color: { argb: BRAND.white } };
  g9.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.emeraldMid } };
  g9.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  g9.border = { bottom: { style: "medium", color: { argb: BRAND.copper } } };

  const h9 = summary.getCell("H9");
  h9.value = "Count";
  h9.font = { name: "Calibri", size: 10, bold: true, color: { argb: BRAND.white } };
  h9.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.emeraldMid } };
  h9.alignment = { vertical: "middle", horizontal: "right" };
  h9.border = { bottom: { style: "medium", color: { argb: BRAND.copper } } };

  if (cfg.collection === "submissions") {
    const types = [
      { label: "Enquiry", count: rows.filter((d) => d.kind !== "audit").length },
      { label: "Free Audit", count: rows.filter((d) => d.kind === "audit").length },
    ];
    types.forEach((t, idx) => {
      const rNum = 10 + idx;
      const cg = summary.getCell(`G${rNum}`);
      cg.value = t.label;
      const ks = KIND_STYLE[t.label];
      cg.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: ks?.fg ?? BRAND.ink } };
      cg.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ks?.bg ?? BRAND.white } };
      cg.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      cg.border = THIN_BORDER;

      const ch = summary.getCell(`H${rNum}`);
      ch.value =
        hasData && kindCol
          ? { formula: `COUNTIF(${dataSheetName}!$${kindCol}$${firstDataRow}:$${kindCol}$${lastDataRow},"${t.label}")`, result: t.count }
          : 0;
      ch.numFmt = "#,##0";
      ch.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: BRAND.ink } };
      ch.fill = { type: "pattern", pattern: "solid", fgColor: { argb: idx % 2 === 1 ? BRAND.ivory : BRAND.white } };
      ch.alignment = { vertical: "middle", horizontal: "right" };
      ch.border = THIN_BORDER;
    });

    // Traffic sources right below Types
    summary.mergeCells("G13:H13");
    const srcTitle = summary.getCell("G13");
    srcTitle.value = "TOP TRAFFIC SOURCES";
    srcTitle.font = { name: "Calibri", size: 11, bold: true, color: { argb: BRAND.emerald } };
    summary.getRow(13).height = 22;

    const srcCounts = new Map<string, number>();
    for (const r of rows) {
      const src =
        String(attribution(r, "utmSource") || "").trim() ||
        String(attribution(r, "referrer") || "").trim() ||
        "Direct / Organic";
      srcCounts.set(src, (srcCounts.get(src) ?? 0) + 1);
    }
    const topSources = [...srcCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (topSources.length === 0) topSources.push(["Direct / Organic", 0]);
    topSources.forEach(([label, count], idx) => {
      const rNum = 14 + idx;
      summary.getRow(rNum).height = 21;
      const zebra = idx % 2 === 1 ? BRAND.ivory : BRAND.white;
      const cg = summary.getCell(`G${rNum}`);
      cg.value = safeText(label);
      cg.font = { name: "Calibri", size: 10, color: { argb: BRAND.ink } };
      cg.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
      cg.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      cg.border = THIN_BORDER;

      const ch = summary.getCell(`H${rNum}`);
      ch.value = count;
      ch.numFmt = "#,##0";
      ch.font = { name: "Calibri", size: 10, bold: true, color: { argb: BRAND.ink } };
      ch.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
      ch.alignment = { vertical: "middle", horizontal: "right" };
      ch.border = THIN_BORDER;
    });
  } else {
    const planCounts = new Map<string, number>();
    for (const r of rows) {
      const plan = String(r.plan || "").trim() || "Custom Quote";
      planCounts.set(plan, (planCounts.get(plan) ?? 0) + 1);
    }
    const topPlans = [...planCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (topPlans.length === 0) topPlans.push(["None yet", 0]);
    topPlans.forEach(([label, count], idx) => {
      const rNum = 10 + idx;
      const zebra = idx % 2 === 1 ? BRAND.ivory : BRAND.white;
      const cg = summary.getCell(`G${rNum}`);
      cg.value = safeText(label);
      cg.font = { name: "Calibri", size: 10.5, color: { argb: BRAND.ink } };
      cg.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
      cg.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
      cg.border = THIN_BORDER;

      const ch = summary.getCell(`H${rNum}`);
      ch.value = count;
      ch.numFmt = "#,##0";
      ch.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: BRAND.ink } };
      ch.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
      ch.alignment = { vertical: "middle", horizontal: "right" };
      ch.border = THIN_BORDER;
    });
  }

  // =========================================================================
  // SHEET 2: STYLED DATA TABLE
  // =========================================================================
  const ws = wb.addWorksheet(cfg.sheetTitle, {
    views: [{ state: "frozen", ySplit: 4, showGridLines: true }],
    properties: { tabColor: { argb: BRAND.emerald } },
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  ws.columns = cfg.columns.map((c) => ({ key: c.header, width: c.width }));
  const lastCol = colLetter(cfg.columns.length);

  // Banner Row 1–2
  ws.mergeCells(`A1:${lastCol}1`);
  const dTitle = ws.getCell("A1");
  dTitle.value = `ZIRKA DIGITAL SOLUTIONS  —  ${cfg.sheetTitle.toUpperCase()}`;
  dTitle.font = { name: "Calibri", size: 15, bold: true, color: { argb: BRAND.white } };
  dTitle.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.emerald } };
  dTitle.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 32;

  ws.mergeCells(`A2:${lastCol}2`);
  const dSub = ws.getCell("A2");
  dSub.value = `Exported ${generatedLabel} ET  ·  ${rows.length} ${rows.length === 1 ? "lead" : "leads"}  ·  Use header dropdowns to filter or sort`;
  dSub.font = { name: "Calibri", size: 10, italic: true, color: { argb: BRAND.gold } };
  dSub.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.emeraldDark } };
  dSub.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  dSub.border = { bottom: { style: "medium", color: { argb: BRAND.copper } } };
  ws.getRow(2).height = 22;
  ws.getRow(3).height = 8;

  // Header Row 4
  const headerRow = ws.getRow(4);
  headerRow.height = 28;
  cfg.columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: BRAND.white } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND.emeraldMid } };
    cell.alignment = {
      vertical: "middle",
      horizontal: col.kind === "currency" ? "right" : col.kind === "stage" || col.kind === "kind" || col.kind === "date" ? "center" : "left",
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: BRAND.emerald } },
      bottom: { style: "medium", color: { argb: BRAND.copper } },
      left: { style: "thin", color: { argb: "FF1F4E3B" } },
      right: { style: "thin", color: { argb: "FF1F4E3B" } },
    };
  });

  // AutoFilter across the data table
  ws.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: Math.max(4, firstDataRow + rows.length - 1), column: cfg.columns.length },
  };

  // Data Rows
  rows.forEach((doc, idx) => {
    const rNum = firstDataRow + idx;
    const row = ws.getRow(rNum);
    const zebra = idx % 2 === 1 ? BRAND.ivory : BRAND.white;
    let maxLines = 1;

    cfg.columns.forEach((col, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      const raw = col.value(doc);

      cell.font = { name: "Calibri", size: 10.5, color: { argb: BRAND.ink } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: zebra } };
      cell.border = THIN_BORDER;
      cell.alignment = { vertical: "middle", horizontal: "left" };

      if (col.kind === "date") {
        const dt = parseDate(raw);
        cell.value = dt ?? "";
        if (dt) cell.numFmt = "mmm dd, yyyy";
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.font = { name: "Calibri", size: 10, color: { argb: BRAND.muted } };
      } else if (col.kind === "currency") {
        const num = raw != null && raw !== "" && !Number.isNaN(Number(raw)) ? Number(raw) : null;
        cell.value = num;
        cell.numFmt = '"$"#,##0';
        cell.alignment = { vertical: "middle", horizontal: "right" };
        if (num && num > 0) {
          cell.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FF166534" } };
        }
      } else if (col.kind === "email") {
        const email = String(raw ?? "").trim();
        if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          cell.value = { text: email, hyperlink: `mailto:${email}` };
          cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF9C5C33" }, underline: true };
        } else {
          cell.value = safeText(raw);
        }
      } else if (col.kind === "url") {
        const href = safeUrl(raw);
        if (href) {
          const display = href.replace(/^https?:\/\//i, "").replace(/\/$/, "");
          cell.value = { text: display, hyperlink: href };
          cell.font = { name: "Calibri", size: 10, color: { argb: "FF1D4ED8" }, underline: true };
        } else {
          cell.value = safeText(raw);
        }
      } else if (col.kind === "stage") {
        const rawStage = String(doc.status ?? "");
        const label = stageLabelFor(cfg.stages, rawStage);
        const stStyle = STAGE_STYLE[rawStage];
        cell.value = label;
        cell.alignment = { vertical: "middle", horizontal: "center" };
        if (stStyle) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: stStyle.bg } };
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: stStyle.fg } };
        }
      } else if (col.kind === "kind") {
        const text = String(raw ?? "");
        const kStyle = KIND_STYLE[text];
        cell.value = text;
        cell.alignment = { vertical: "middle", horizontal: "center" };
        if (kStyle) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: kStyle.bg } };
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: kStyle.fg } };
        }
      } else if (col.kind === "wrap") {
        const text = safeText(raw);
        cell.value = text;
        cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
        if (text) {
          const estLines = Math.min(5, Math.ceil(text.length / Math.max(18, col.width - 4)) + (text.match(/\n/g)?.length ?? 0));
          if (estLines > maxLines) maxLines = estLines;
        }
      } else {
        cell.value = safeText(raw);
        if (col.header === "Name") {
          cell.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: BRAND.ink } };
        }
      }
    });

    row.height = Math.max(24, Math.min(82, maxLines * 16 + 8));
  });

  // Totals Footer Row on Data Sheet
  const footerRowNum = firstDataRow + rows.length;
  const fRow = ws.getRow(footerRowNum);
  fRow.height = 26;
  cfg.columns.forEach((col, cIdx) => {
    const cell = fRow.getCell(cIdx + 1);
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEDE6D8" } };
    cell.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: BRAND.emerald } };
    cell.border = {
      top: { style: "medium", color: { argb: BRAND.copper } },
      bottom: { style: "double", color: { argb: BRAND.emerald } },
      left: { style: "thin", color: { argb: BRAND.border } },
      right: { style: "thin", color: { argb: BRAND.border } },
    };
    if (cIdx === 0) {
      cell.value = `Total (${rows.length})`;
      cell.alignment = { vertical: "middle", horizontal: "left" };
    } else if (col.kind === "currency" && hasData) {
      const colL = colLetter(cIdx + 1);
      cell.value = { formula: `SUM(${colL}${firstDataRow}:${colL}${lastDataRow})`, result: totalDealAll };
      cell.numFmt = '"$"#,##0';
      cell.alignment = { vertical: "middle", horizontal: "right" };
    }
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

const exportEndpoint = (cfg: ExportConfig): Endpoint => ({
  // GET /api/<collection>/export  (Excel .xlsx by default; ?format=csv for plain CSV)
  path: "/export",
  method: "get",
  handler: async (req) => {
    if (!canExport(req)) {
      return Response.json({ message: "Only admins can download leads." }, { status: 403 });
    }
    const rows: Row[] = [];
    for (let page = 1; ; page++) {
      const result = await req.payload.find({
        collection: cfg.collection,
        depth: 1,
        limit: 500,
        page,
        sort: "-createdAt",
        overrideAccess: false,
        user: req.user,
      });
      rows.push(...(result.docs as unknown as Row[]));
      if (!result.hasNextPage || rows.length >= 20000) break;
    }

    const stamp = new Date().toISOString().slice(0, 10);
    const url = req.url ? new URL(req.url, "http://localhost") : null;
    const wantCsv = url?.searchParams.get("format") === "csv";

    if (wantCsv) {
      const lines = [
        cfg.columns.map((c) => csvCell(c.header)).join(","),
        ...rows.map((doc) =>
          cfg.columns
            .map((c) => {
              if (c.kind === "date") return csvCell(isoDate(c.value(doc)));
              if (c.kind === "stage") return csvCell(stageLabelFor(cfg.stages, doc.status));
              return csvCell(c.value(doc));
            })
            .join(",")
        ),
      ];
      return new Response(`\uFEFF${lines.join("\r\n")}\r\n`, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${cfg.filename}-${stamp}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const xlsx = await buildWorkbook(cfg, rows);
    return new Response(new Uint8Array(xlsx), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${cfg.filename}-${stamp}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  },
});

export const submissionsExport = exportEndpoint({
  collection: "submissions",
  filename: "zirka-enquiries",
  sheetTitle: "Enquiries",
  reportHeading: "Enquiries & Audits Report",
  stages: LEAD_STAGES.enquiry,
  columns: [
    { header: "Received", width: 15, kind: "date", value: (d) => d.createdAt },
    { header: "Type", width: 14, kind: "kind", value: (d) => (d.kind === "audit" ? "Free Audit" : "Enquiry") },
    { header: "Name", width: 22, value: (d) => d.name },
    { header: "Email", width: 28, kind: "email", value: (d) => d.email },
    { header: "Phone / WhatsApp", width: 19, value: (d) => d.phone },
    { header: "Business", width: 22, value: (d) => d.company },
    { header: "Website", width: 26, kind: "url", value: (d) => d.website },
    { header: "Main Goal", width: 28, value: (d) => d.goal },
    { header: "Budget", width: 18, value: (d) => d.budget },
    { header: "Message", width: 42, kind: "wrap", value: (d) => d.message },
    { header: "Stage", width: 17, kind: "stage", value: (d) => d.status },
    { header: "Follow Up On", width: 15, kind: "date", value: (d) => d.followUp },
    { header: "Deal Value (USD)", width: 17, kind: "currency", value: (d) => d.dealValue },
    { header: "Won On", width: 15, kind: "date", value: (d) => d.wonAt },
    { header: "Notes", width: 38, kind: "wrap", value: (d) => d.notes },
    { header: "UTM Source", width: 16, value: (d) => attribution(d, "utmSource") },
    { header: "UTM Medium", width: 16, value: (d) => attribution(d, "utmMedium") },
    { header: "UTM Campaign", width: 20, value: (d) => attribution(d, "utmCampaign") },
    { header: "Landing Page", width: 22, value: (d) => attribution(d, "landingPage") },
    { header: "Referring Site", width: 22, value: (d) => attribution(d, "referrer") },
  ],
});

export const quotesExport = exportEndpoint({
  collection: "quotes",
  filename: "zirka-quote-requests",
  sheetTitle: "Quote Requests",
  reportHeading: "Quote Requests Report",
  stages: LEAD_STAGES.quote,
  columns: [
    { header: "Received", width: 15, kind: "date", value: (d) => d.createdAt },
    { header: "Name", width: 22, value: (d) => d.name },
    { header: "Email", width: 28, kind: "email", value: (d) => d.email },
    { header: "Phone", width: 19, value: (d) => d.phone },
    { header: "Business", width: 22, value: (d) => d.company },
    { header: "Plan", width: 22, value: (d) => d.plan },
    {
      header: "Services",
      width: 30,
      kind: "wrap",
      value: (d) =>
        ((d.services as unknown[]) ?? [])
          .map((s) => (typeof s === "object" && s ? (s as { name?: string }).name : null))
          .filter(Boolean),
    },
    { header: "Monthly Budget", width: 18, value: (d) => d.budget },
    { header: "Timeline", width: 18, value: (d) => d.timeline },
    { header: "Details", width: 42, kind: "wrap", value: (d) => d.details },
    { header: "Stage", width: 17, kind: "stage", value: (d) => d.status },
    { header: "Follow Up On", width: 15, kind: "date", value: (d) => d.followUp },
    { header: "Deal Value (USD)", width: 17, kind: "currency", value: (d) => d.dealValue },
    { header: "Won On", width: 15, kind: "date", value: (d) => d.wonAt },
    { header: "Notes", width: 38, kind: "wrap", value: (d) => d.notes },
  ],
});
