/** Shared 16-feature validation module matching FastAPI/Pydantic PropertyInput contract. */

import type { AreaType, PropertyInput, SupportedCity } from "../types/api";

export const SUPPORTED_CITIES: readonly SupportedCity[] = [
  "Bangalore",
  "Pune",
  "Mumbai",
  "Nagpur",
];

export const VALID_AREA_TYPES: readonly AreaType[] = ["carpet", "super"];

export const ALLOWED_BATCH_HEADERS = new Set<string>([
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
]);

export const REQUIRED_BATCH_HEADERS = ["city", "area_sqft", "area_type"] as const;

export function parseOptionalFiniteNumber(raw: string | null | undefined): {
  value: number | null;
  invalid: boolean;
} {
  if (raw == null || raw.trim() === "") {
    return { value: null, invalid: false };
  }
  const n = Number(raw.trim());
  if (!Number.isFinite(n)) {
    return { value: null, invalid: true };
  }
  return { value: n, invalid: false };
}

export function parseStrictBoolean(raw: string | boolean | null | undefined): boolean | null {
  if (typeof raw === "boolean") return raw;
  if (raw == null || raw.trim() === "") return false;
  const v = raw.trim().toLowerCase();
  if (v === "true" || v === "1" || v === "yes" || v === "y") return true;
  if (v === "false" || v === "0" || v === "no" || v === "n") return false;
  return null;
}

export function isValidHalfIncrement(val: number): boolean {
  const doubled = val * 2;
  return Math.abs(doubled - Math.round(doubled)) < 1e-9;
}

export interface RawPropertyFields {
  city: string;
  area_sqft: string;
  area_type: string;
  bhk?: string;
  bathroom_num?: string;
  balcony_num?: string;
  floor_num?: string;
  total_floors?: string;
  parking_covered?: string;
  furnishing?: string;
  transaction?: string;
  facing?: string;
  ownership?: string;
  overlooking_park?: string | boolean;
  overlooking_pool?: string | boolean;
  overlooking_main_road?: string | boolean;
}

export interface PropertyValidationResult {
  ok: boolean;
  fieldErrors: Record<string, string>;
  errors: string[];
  property: PropertyInput | null;
}

export function validatePropertyFields(raw: RawPropertyFields): PropertyValidationResult {
  const fieldErrors: Record<string, string> = {};

  const cityTrim = (raw.city ?? "").trim();
  const cityNorm = cityTrim ? cityTrim.charAt(0).toUpperCase() + cityTrim.slice(1).toLowerCase() : "";
  if (!SUPPORTED_CITIES.includes(cityNorm as SupportedCity)) {
    fieldErrors.city = `Unsupported city '${cityTrim}'`;
  }

  const areaTypeNorm = (raw.area_type ?? "").trim().toLowerCase();
  if (!VALID_AREA_TYPES.includes(areaTypeNorm as AreaType)) {
    fieldErrors.area_type = `Invalid area_type '${raw.area_type ?? ""}'`;
  }

  const area = parseOptionalFiniteNumber(raw.area_sqft);
  if (area.invalid || area.value === null || area.value <= 0 || area.value > 100000) {
    fieldErrors.area_sqft = "Enter a valid area between 1 and 100,000 sq.ft.";
  }

  const bhk = parseOptionalFiniteNumber(raw.bhk);
  if (
    bhk.invalid ||
    (bhk.value !== null && (bhk.value < 0.5 || bhk.value > 20 || !isValidHalfIncrement(bhk.value)))
  ) {
    fieldErrors.bhk = "BHK must be between 0.5 and 20 in 0.5 increments (e.g. 1, 1.5, 2).";
  }

  const bath = parseOptionalFiniteNumber(raw.bathroom_num);
  if (bath.invalid || (bath.value !== null && (bath.value < 0 || bath.value > 20))) {
    fieldErrors.bathroom_num = "Must be 0–20.";
  }

  const balc = parseOptionalFiniteNumber(raw.balcony_num);
  if (balc.invalid || (balc.value !== null && (balc.value < 0 || balc.value > 20))) {
    fieldErrors.balcony_num = "Must be 0–20.";
  }

  const fl = parseOptionalFiniteNumber(raw.floor_num);
  if (fl.invalid || (fl.value !== null && (fl.value < -5 || fl.value > 150))) {
    fieldErrors.floor_num = "Must be -5 to 150.";
  }

  const totFl = parseOptionalFiniteNumber(raw.total_floors);
  if (totFl.invalid || (totFl.value !== null && (totFl.value < 1 || totFl.value > 150))) {
    fieldErrors.total_floors = "Must be 1 to 150.";
  }

  if (fl.value !== null && totFl.value !== null && fl.value > totFl.value) {
    fieldErrors.floor_num = "Floor cannot exceed total floors.";
  }

  const park = parseOptionalFiniteNumber(raw.parking_covered);
  if (park.invalid || (park.value !== null && (park.value < 0 || park.value > 10))) {
    fieldErrors.parking_covered = "Must be 0–10.";
  }

  const ovPark = parseStrictBoolean(raw.overlooking_park);
  const ovPool = parseStrictBoolean(raw.overlooking_pool);
  const ovRoad = parseStrictBoolean(raw.overlooking_main_road);
  if (ovPark === null || ovPool === null || ovRoad === null) {
    fieldErrors.overlooking = "Overlooking flags must be true/false/1/0/yes/no.";
  }

  const errors = Object.values(fieldErrors);
  if (errors.length > 0 || area.value === null || ovPark === null || ovPool === null || ovRoad === null) {
    return { ok: false, fieldErrors, errors, property: null };
  }

  return {
    ok: true,
    fieldErrors: {},
    errors: [],
    property: {
      city: cityNorm as SupportedCity,
      area_type: areaTypeNorm as AreaType,
      area_sqft: area.value,
      bhk: bhk.value,
      bathroom_num: bath.value,
      balcony_num: balc.value,
      floor_num: fl.value,
      total_floors: totFl.value,
      parking_covered: park.value,
      furnishing: (raw.furnishing ?? "").trim() || "Unknown",
      transaction: (raw.transaction ?? "").trim() || "Unknown",
      facing: (raw.facing ?? "").trim() || "Unknown",
      ownership: (raw.ownership ?? "").trim() || "Unknown",
      overlooking_park: ovPark,
      overlooking_pool: ovPool,
      overlooking_main_road: ovRoad,
    },
  };
}
