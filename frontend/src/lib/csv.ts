/** Hardened RFC-4180 CSV parser, strict header/row validator & formula-safe CSV exporter. */

import type { BatchPredictionResponse, PropertyInput } from "../types/api";
import {
  ALLOWED_BATCH_HEADERS,
  REQUIRED_BATCH_HEADERS,
  validatePropertyFields,
} from "./validation.ts";

export const MAX_BATCH_RECORDS = 200;
export const MAX_CSV_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export interface ParsedBatchRow {
  rowNumber: number;
  raw: Record<string, string>;
  property: PropertyInput | null;
  errors: string[];
}

export interface ParsedCsvResult {
  rows: ParsedBatchRow[];
  totalRows: number;
  validCount: number;
  invalidCount: number;
  missingRequiredHeaders: string[];
  fatalError: string | null;
}

/**
 * Strict RFC-4180 state-machine CSV parser.
 * Rejects unclosed quotes, illegal quotes inside unquoted fields, and trailing
 * characters after closing quotes.
 */
export function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, ""); // strip UTF-8 BOM
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let justClosedQuote = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
        justClosedQuote = true;
      } else {
        field += ch;
      }
    } else if (justClosedQuote) {
      if (ch === ",") {
        row.push(field);
        field = "";
        justClosedQuote = false;
      } else if (ch === "\r" && next === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        justClosedQuote = false;
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        justClosedQuote = false;
      } else {
        throw new Error(`Malformed CSV: unexpected character '${ch}' after closing quote.`);
      }
    } else if (ch === '"') {
      if (field.length > 0) {
        throw new Error("Malformed CSV: unexpected quote inside unquoted field.");
      }
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new Error("Malformed CSV: unclosed quotation mark detected.");
  }

  if (field.length > 0 || row.length > 0 || justClosedQuote) {
    row.push(field);
    rows.push(row);
  }

  // Drop completely empty trailing/blank lines
  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

export function parseAndValidateBatchCsv(text: string): ParsedCsvResult {
  if (!text || !text.trim()) {
    return {
      rows: [],
      totalRows: 0,
      validCount: 0,
      invalidCount: 0,
      missingRequiredHeaders: [],
      fatalError: "The uploaded CSV file is empty.",
    };
  }

  let matrix: string[][];
  try {
    matrix = parseCsvMatrix(text);
  } catch (err) {
    return {
      rows: [],
      totalRows: 0,
      validCount: 0,
      invalidCount: 0,
      missingRequiredHeaders: [],
      fatalError: err instanceof Error ? err.message : "Failed to parse CSV.",
    };
  }

  if (matrix.length < 2) {
    return {
      rows: [],
      totalRows: 0,
      validCount: 0,
      invalidCount: 0,
      missingRequiredHeaders: [],
      fatalError: "CSV must include a header row and at least one property data row.",
    };
  }

  const headers = matrix[0].map((h) => h.trim().toLowerCase());

  // Reject duplicate normalized headers
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const h of headers) {
    if (seen.has(h)) duplicates.add(h);
    seen.add(h);
  }
  if (duplicates.size > 0) {
    return {
      rows: [],
      totalRows: 0,
      validCount: 0,
      invalidCount: 0,
      missingRequiredHeaders: [],
      fatalError: `Duplicate CSV header(s) after normalization: ${[...duplicates].join(", ")}.`,
    };
  }

  // Report ALL missing required headers together
  const missingReq = REQUIRED_BATCH_HEADERS.filter((req) => !headers.includes(req));
  if (missingReq.length > 0) {
    return {
      rows: [],
      totalRows: 0,
      validCount: 0,
      invalidCount: 0,
      missingRequiredHeaders: [...missingReq],
      fatalError: `Missing required CSV column(s): ${missingReq.join(", ")}.`,
    };
  }

  // Reject unknown/unsupported headers instead of silently ignoring them
  const unknownHeaders = headers.filter((h) => !ALLOWED_BATCH_HEADERS.has(h));
  if (unknownHeaders.length > 0) {
    return {
      rows: [],
      totalRows: 0,
      validCount: 0,
      invalidCount: 0,
      missingRequiredHeaders: [],
      fatalError: `Unsupported CSV column(s): ${unknownHeaders.join(", ")}. File must match the 16-feature EstateIQ schema.`,
    };
  }

  const dataRows = matrix.slice(1);
  if (dataRows.length > MAX_BATCH_RECORDS) {
    return {
      rows: [],
      totalRows: dataRows.length,
      validCount: 0,
      invalidCount: 0,
      missingRequiredHeaders: [],
      fatalError: `CSV contains ${dataRows.length} rows, exceeding the maximum limit of ${MAX_BATCH_RECORDS} records.`,
    };
  }

  const parsedRows: ParsedBatchRow[] = [];
  let validCount = 0;

  dataRows.forEach((cells, idx) => {
    const rowNumber = idx + 1;
    const raw: Record<string, string> = {};
    headers.forEach((h, cIdx) => {
      raw[h] = (cells[cIdx] ?? "").trim();
    });

    if (cells.length !== headers.length) {
      parsedRows.push({
        rowNumber,
        raw,
        property: null,
        errors: [`Column count mismatch: expected ${headers.length}, got ${cells.length}`],
      });
      return;
    }

    const res = validatePropertyFields({
      city: raw.city ?? "",
      area_sqft: raw.area_sqft ?? "",
      area_type: raw.area_type ?? "",
      bhk: raw.bhk,
      bathroom_num: raw.bathroom_num,
      balcony_num: raw.balcony_num,
      floor_num: raw.floor_num,
      total_floors: raw.total_floors,
      parking_covered: raw.parking_covered,
      furnishing: raw.furnishing,
      transaction: raw.transaction,
      facing: raw.facing,
      ownership: raw.ownership,
      overlooking_park: raw.overlooking_park,
      overlooking_pool: raw.overlooking_pool,
      overlooking_main_road: raw.overlooking_main_road,
    });

    if (res.ok && res.property) {
      validCount++;
      parsedRows.push({ rowNumber, raw, property: res.property, errors: [] });
    } else {
      parsedRows.push({ rowNumber, raw, property: null, errors: res.errors });
    }
  });

  return {
    rows: parsedRows,
    totalRows: parsedRows.length,
    validCount,
    invalidCount: parsedRows.length - validCount,
    missingRequiredHeaders: [],
    fatalError: null,
  };
}

/**
 * Safe CSV cell serializer with spreadsheet formula-injection neutralization.
 * Preserves genuine JS numbers untouched; neutralizes strings beginning with
 * optional whitespace/control chars followed by '=', '+', '-', or '@'.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  const s = String(value);
  const neutralized = /^[\s\u0000-\u001F]*[=+\-@]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildBatchResultsCsv(
  validRows: ParsedBatchRow[],
  response: BatchPredictionResponse
): string {
  const headers = [
    "row_number",
    "city",
    "area_sqft",
    "area_type",
    "bhk",
    "bathroom_num",
    "balcony_num",
    "floor_num",
    "total_floors",
    "parking_covered",
    "furnishing",
    "transaction",
    "facing",
    "ownership",
    "overlooking_park",
    "overlooking_pool",
    "overlooking_main_road",
    "status",
    "estimated_price_inr",
    "lower_bound_inr",
    "upper_bound_inr",
    "interval_level_pct",
    "model_version",
    "calibration_version",
    "warnings",
    "error",
  ];

  const lines = [headers.map(escapeCsvCell).join(",")];
  response.results.forEach((res) => {
    const src = validRows[res.index]?.property;
    const pred = res.prediction;
    const warnings = pred
      ? [
          ...pred.warnings.invalid_input,
          ...pred.warnings.unsupported_category,
          ...pred.warnings.unseen_combination,
          ...pred.warnings.out_of_range_numeric,
          ...pred.warnings.high_uncertainty_warning,
          pred.warnings.city_uncertainty_notice,
        ].join(" | ")
      : "";

    const rowValues = [
      validRows[res.index]?.rowNumber ?? res.index + 1,
      src?.city ?? "",
      src?.area_sqft ?? "",
      src?.area_type ?? "",
      src?.bhk ?? "",
      src?.bathroom_num ?? "",
      src?.balcony_num ?? "",
      src?.floor_num ?? "",
      src?.total_floors ?? "",
      src?.parking_covered ?? "",
      src?.furnishing ?? "",
      src?.transaction ?? "",
      src?.facing ?? "",
      src?.ownership ?? "",
      src?.overlooking_park ?? "",
      src?.overlooking_pool ?? "",
      src?.overlooking_main_road ?? "",
      res.valid ? "success" : "failed",
      pred?.estimated_price_inr ?? "",
      pred?.prediction_interval.lower_inr ?? "",
      pred?.prediction_interval.upper_inr ?? "",
      pred?.selected_interval_level ?? response.selected_interval_level,
      response.model_version,
      response.calibration_version,
      warnings,
      res.error ?? "",
    ];
    lines.push(rowValues.map(escapeCsvCell).join(","));
  });

  return lines.join("\n");
}

export const SAMPLE_BATCH_CSV = [
  "city,area_sqft,area_type,bhk,bathroom_num,balcony_num,floor_num,total_floors,parking_covered,furnishing,transaction,facing,ownership,overlooking_park,overlooking_pool,overlooking_main_road",
  "Pune,950,carpet,2,2,1,4,12,1,Semi-Furnished,Resale,East,Freehold,true,false,false",
  "Bangalore,1250,super,3,3,2,8,16,1,Semi-Furnished,New Property,North-East,Freehold,true,true,false",
  "Mumbai,750,carpet,2,2,1,12,24,1,Furnished,Resale,West,Co-operative Society,false,false,true",
  "Nagpur,1000,super,2,2,1,2,6,1,Unfurnished,Resale,East,Freehold,false,false,false",
].join("\n");
