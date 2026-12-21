/** Reliable RFC-4180 CSV parser, 16-feature validator & formula-safe CSV exporter. */

import type { BatchPredictionResponse, PropertyInput, SupportedCity } from "../types/api";

export const MAX_BATCH_RECORDS = 200;
export const MAX_CSV_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

const SUPPORTED_CITIES: SupportedCity[] = ["Bangalore", "Pune", "Mumbai", "Nagpur"];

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

/** Full RFC-4180 state-machine CSV parser supporting quotes, commas, escaped quotes & newlines. */
export function parseCsvMatrix(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, ""); // strip UTF-8 BOM
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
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

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Drop completely empty trailing lines
  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

function parseBool(raw: string | undefined): boolean | null {
  if (raw == null || raw.trim() === "") return false;
  const v = raw.trim().toLowerCase();
  if (["true", "1", "yes", "y"].includes(v)) return true;
  if (["false", "0", "no", "n"].includes(v)) return false;
  return null;
}

function parseOptNum(raw: string | undefined): { value: number | null; invalid: boolean } {
  if (raw == null || raw.trim() === "") return { value: null, invalid: false };
  const n = Number(raw.trim());
  if (!Number.isFinite(n)) return { value: null, invalid: true };
  return { value: n, invalid: false };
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
  const required = ["city", "area_sqft", "area_type"];
  const missingReq = required.filter((req) => !headers.includes(req));
  if (missingReq.length > 0) {
    return {
      rows: [],
      totalRows: 0,
      validCount: 0,
      invalidCount: 0,
      missingRequiredHeaders: missingReq,
      fatalError: `Missing required CSV column(s): ${missingReq.join(", ")}.`,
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
    const raw: Record<string, string> = {};
    headers.forEach((h, cIdx) => {
      raw[h] = (cells[cIdx] ?? "").trim();
    });

    const errors: string[] = [];

    const cityRaw = raw.city ?? "";
    const cityNorm = cityRaw.charAt(0).toUpperCase() + cityRaw.slice(1).toLowerCase();
    const cityValid = SUPPORTED_CITIES.includes(cityNorm as SupportedCity);
    if (!cityValid) errors.push(`Unsupported city '${cityRaw}'`);

    const areaTypeRaw = (raw.area_type ?? "").toLowerCase();
    const areaTypeValid = areaTypeRaw === "carpet" || areaTypeRaw === "super";
    if (!areaTypeValid) errors.push(`Invalid area_type '${raw.area_type ?? ""}'`);

    const areaNum = parseOptNum(raw.area_sqft);
    if (areaNum.invalid || areaNum.value === null || areaNum.value <= 0 || areaNum.value > 100000) {
      errors.push("area_sqft must be between 1 and 100,000");
    }

    const bhk = parseOptNum(raw.bhk);
    if (bhk.invalid || (bhk.value !== null && (bhk.value <= 0 || bhk.value > 20))) {
      errors.push("bhk must be between 0.5 and 20");
    }
    const bath = parseOptNum(raw.bathroom_num);
    if (bath.invalid || (bath.value !== null && (bath.value < 0 || bath.value > 20))) {
      errors.push("bathroom_num must be 0–20");
    }
    const balc = parseOptNum(raw.balcony_num);
    if (balc.invalid || (balc.value !== null && (balc.value < 0 || balc.value > 20))) {
      errors.push("balcony_num must be 0–20");
    }
    const fl = parseOptNum(raw.floor_num);
    if (fl.invalid || (fl.value !== null && (fl.value < -5 || fl.value > 150))) {
      errors.push("floor_num must be -5 to 150");
    }
    const totFl = parseOptNum(raw.total_floors);
    if (totFl.invalid || (totFl.value !== null && (totFl.value < 1 || totFl.value > 150))) {
      errors.push("total_floors must be 1–150");
    }
    if (fl.value !== null && totFl.value !== null && fl.value > totFl.value) {
      errors.push("floor_num cannot exceed total_floors");
    }
    const park = parseOptNum(raw.parking_covered);
    if (park.invalid || (park.value !== null && (park.value < 0 || park.value > 10))) {
      errors.push("parking_covered must be 0–10");
    }

    const ovPark = parseBool(raw.overlooking_park);
    const ovPool = parseBool(raw.overlooking_pool);
    const ovRoad = parseBool(raw.overlooking_main_road);
    if (ovPark === null || ovPool === null || ovRoad === null) {
      errors.push("overlooking flags must be true/false/1/0/yes/no");
    }

    if (errors.length === 0 && areaNum.value !== null && ovPark !== null && ovPool !== null && ovRoad !== null) {
      validCount++;
      parsedRows.push({
        rowNumber: idx + 1,
        raw,
        property: {
          city: cityNorm as SupportedCity,
          area_type: areaTypeRaw as "carpet" | "super",
          area_sqft: areaNum.value,
          bhk: bhk.value,
          bathroom_num: bath.value,
          balcony_num: balc.value,
          floor_num: fl.value,
          total_floors: totFl.value,
          parking_covered: park.value,
          furnishing: raw.furnishing || "Unknown",
          transaction: raw.transaction || "Unknown",
          facing: raw.facing || "Unknown",
          ownership: raw.ownership || "Unknown",
          overlooking_park: ovPark,
          overlooking_pool: ovPool,
          overlooking_main_road: ovRoad,
        },
        errors: [],
      });
    } else {
      parsedRows.push({ rowNumber: idx + 1, raw, property: null, errors });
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

/** Escape CSV cell and neutralize spreadsheet formula injection (=, +, -, @, \t, \r). */
export function escapeCsvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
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
