import * as XLSX from "xlsx";

function normalizeCell(v: unknown): string {
  if (v == null || v === "") return "";
  if (v instanceof Date) {
    if (!Number.isNaN(v.getTime())) {
      return v.toISOString().slice(0, 10);
    }
    return "";
  }
  if (typeof v === "number") {
    if (Number.isFinite(v) && v > 20000 && v < 60000) {
      const excelEpoch = new Date(Date.UTC(1899, 11, 30));
      const ms = excelEpoch.getTime() + v * 86400000;
      const d = new Date(ms);
      return d.toISOString().slice(0, 10);
    }
    return String(v);
  }
  return String(v).trim();
}

/**
 * Reads the first worksheet from an .xlsx / .xls buffer into plain string rows
 * (same shape as Papa CSV with header row), for `csvRowToContentPlanRow`.
 */
export function parseExcelBufferToRows(buffer: ArrayBuffer): Record<string, string>[] {
  const wb = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return [];
  const sheet = wb.Sheets[sheetName];
  if (!sheet) return [];

  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
    raw: false,
  });

  return raw
    .map((row) => {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(row)) {
        if (k.startsWith("__")) continue;
        out[k] = normalizeCell(v);
      }
      return out;
    })
    .filter((r) => Object.values(r).some((v) => v !== ""));
}
