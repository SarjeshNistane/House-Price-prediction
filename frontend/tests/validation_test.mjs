import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isValidHalfIncrement,
  parseStrictBoolean,
  validatePropertyFields,
} from "../src/lib/validation.ts";
import {
  buildBatchResultsCsv,
  escapeCsvCell,
  MAX_BATCH_RECORDS,
  MAX_CSV_FILE_BYTES,
  parseAndValidateBatchCsv,
} from "../src/lib/csv.ts";

test("BHK validates 0.5 increment convention strictly", () => {
  assert.equal(isValidHalfIncrement(1), true);
  assert.equal(isValidHalfIncrement(1.5), true);
  assert.equal(isValidHalfIncrement(2.5), true);
  assert.equal(isValidHalfIncrement(1.2), false);
  const bad = validatePropertyFields({ city: "Pune", area_sqft: "950", area_type: "carpet", bhk: "1.2" });
  assert.equal(bad.ok, false);
  assert.ok(bad.fieldErrors.bhk);
});

test("strict boolean parser never coerces string 'false' to true", () => {
  assert.equal(parseStrictBoolean("false"), false);
  assert.equal(parseStrictBoolean("0"), false);
  assert.equal(parseStrictBoolean("no"), false);
  assert.equal(parseStrictBoolean("true"), true);
  assert.equal(parseStrictBoolean("1"), true);
  assert.equal(parseStrictBoolean("yes"), true);
  assert.equal(parseStrictBoolean("maybe"), null);
});

test("rejects duplicate normalized CSV headers", () => {
  const csv = "city, City ,area_sqft,area_type\nPune,Pune,900,carpet";
  const res = parseAndValidateBatchCsv(csv);
  assert.match(res.fatalError ?? "", /duplicate/i);
});

test("rejects unknown/unsupported CSV headers instead of ignoring them", () => {
  const csv = "city,area_sqft,area_type,locality\nPune,900,carpet,Baner";
  const res = parseAndValidateBatchCsv(csv);
  assert.match(res.fatalError ?? "", /unsupported.*locality/i);
});

test("rejects illegal quotes inside unquoted fields and trailing chars after quote", () => {
  const bad1 = parseAndValidateBatchCsv('city,area_sqft,area_type\nPu"ne,900,carpet');
  assert.match(bad1.fatalError ?? "", /quote/i);
  const bad2 = parseAndValidateBatchCsv('city,area_sqft,area_type\n"Pune"x,900,carpet');
  assert.match(bad2.fatalError ?? "", /after closing quote/i);
});

test("flags row-level column count mismatch without shifting cells", () => {
  const csv = "city,area_sqft,area_type\nPune,900,carpet,EXTRA";
  const res = parseAndValidateBatchCsv(csv);
  assert.equal(res.invalidCount, 1);
  assert.match(res.rows[0].errors[0], /column count mismatch/i);
});

test("formula-injection neutralizes whitespace/control-prefixed formulas while preserving numbers", () => {
  assert.equal(escapeCsvCell("=1+1"), "'=1+1");
  assert.equal(escapeCsvCell("  =SUM(A1:A2)"), "'  =SUM(A1:A2)");
  assert.equal(escapeCsvCell("\t+cmd|' /C calc'!A0"), "'\t+cmd|' /C calc'!A0");
  assert.equal(escapeCsvCell("\r\n@SUM(A1:A2)"), '"\'\r\n@SUM(A1:A2)"');
  assert.equal(escapeCsvCell(-10), "-10"); // genuine numeric preserved
  assert.equal(escapeCsvCell(8500000), "8500000");
  assert.equal(escapeCsvCell("-10"), "'-10"); // string starting with '-' neutralized
  assert.equal(escapeCsvCell("Ordinary text"), "Ordinary text");
});

test("enforces 200-record limit across ALL non-empty rows (valid + invalid)", () => {
  assert.equal(MAX_CSV_FILE_BYTES, 2 * 1024 * 1024);
  assert.equal(MAX_BATCH_RECORDS, 200);

  const header = "city,area_sqft,area_type";
  const validLine = "Pune,950,carpet";
  const invalidLine = "Chennai,-10,carpet";

  // Exactly 200 mixed rows (100 valid + 100 invalid) -> accepted
  const mixed200 = [header, ...Array(100).fill(validLine), ...Array(100).fill(invalidLine)].join("\n");
  const res200 = parseAndValidateBatchCsv(mixed200);
  assert.equal(res200.fatalError, null);
  assert.equal(res200.totalRows, 200);
  assert.equal(res200.validCount, 100);
  assert.equal(res200.invalidCount, 100);

  // 201 mixed rows (100 valid + 101 invalid) -> rejected
  const mixed201 = [header, ...Array(100).fill(validLine), ...Array(101).fill(invalidLine)].join("\n");
  const res201 = parseAndValidateBatchCsv(mixed201);
  assert.equal(res201.totalRows, 201);
  assert.match(res201.fatalError ?? "", /exceeding the maximum limit of 200/i);

  // 200 non-empty rows + blank lines -> still accepted (blank lines excluded)
  const withBlanks = [header, "", ...Array(200).fill(validLine), "   ", ""].join("\n");
  const resBlanks = parseAndValidateBatchCsv(withBlanks);
  assert.equal(resBlanks.fatalError, null);
  assert.equal(resBlanks.totalRows, 200);
});

test("handles zero valid rows without fatal error and reports row-level issues", () => {
  const csv = "city,area_sqft,area_type\nChennai,900,carpet\nPune,-5,carpet";
  const res = parseAndValidateBatchCsv(csv);
  assert.equal(res.fatalError, null);
  assert.equal(res.totalRows, 2);
  assert.equal(res.validCount, 0);
  assert.equal(res.invalidCount, 2);
});

test("strict RFC-4180 parsing handles BOM, CRLF, LF, quoted commas, escaped quotes, embedded newlines, and unclosed quotes", () => {
  // UTF-8 BOM + CRLF + header casing/whitespace + quoted commas + escaped quotes + embedded newline
  const tricky =
    "\uFEFF City , AREA_SQFT , Area_Type , Furnishing \r\n" +
    'Pune,950,carpet,"Semi-Furnished, ""Corner""\nUnit"\r\n' +
    'Bangalore,1200,super,"Unfurnished"\n';
  const res = parseAndValidateBatchCsv(tricky);
  assert.equal(res.fatalError, null);
  assert.equal(res.validCount, 2);
  assert.equal(res.rows[0].property.furnishing, 'Semi-Furnished, "Corner"\nUnit');
  assert.equal(res.rows[1].property.city, "Bangalore");

  // Unclosed quote rejected
  const unclosed = 'city,area_sqft,area_type\n"Pune,950,carpet';
  assert.match(parseAndValidateBatchCsv(unclosed).fatalError ?? "", /unclosed/i);

  // Missing multiple required headers reported together
  const missingAll = "bhk,furnishing\n2,Semi-Furnished";
  const missRes = parseAndValidateBatchCsv(missingAll);
  assert.deepEqual(missRes.missingRequiredHeaders, ["city", "area_sqft", "area_type"]);
  assert.match(missRes.fatalError ?? "", /city, area_sqft, area_type/);

  // Missing columns flagged at row level without shifting
  const shortRow = "city,area_sqft,area_type\nPune,950";
  const shortRes = parseAndValidateBatchCsv(shortRow);
  assert.equal(shortRes.invalidCount, 1);
  assert.match(shortRes.rows[0].errors[0], /expected 3, got 2/i);
});

test("formula-injection neutralizes all control/whitespace prefixes and escapes CSV metacharacters", () => {
  assert.equal(escapeCsvCell("-1+2"), "'-1+2");
  assert.equal(escapeCsvCell("@SUM(A1:A2)"), "'@SUM(A1:A2)");
  assert.equal(escapeCsvCell("\x00=1+1"), "'\x00=1+1");
  assert.equal(escapeCsvCell("\r=1+1"), '"\'\r=1+1"');
  assert.equal(escapeCsvCell("\n-1+2"), '"\'\n-1+2"');
  assert.equal(escapeCsvCell('a,"b"'), '"a,""b"""');
});

test("buildBatchResultsCsv maps out-of-order backend indices, preserves original row numbers, partial failures, and warnings", () => {
  const csv = [
    "city,area_sqft,area_type",
    "Pune,950,carpet", // row 1 (valid -> sent index 0)
    "Chennai,-10,carpet", // row 2 (invalid -> skipped before API)
    "Mumbai,750,carpet", // row 3 (valid -> sent index 1)
  ].join("\n");
  const parsed = parseAndValidateBatchCsv(csv);
  const validRows = parsed.rows.filter((r) => r.property !== null);
  assert.deepEqual(
    validRows.map((r) => r.rowNumber),
    [1, 3]
  );

  // Simulated out-of-order response with partial failure on index 0 and warning on index 1
  const response = {
    total_records: 2,
    valid_count: 1,
    invalid_count: 1,
    selected_interval_level: 95,
    model_name: "HistGradientBoostingRegressor",
    model_version: "1.0.0-conformal",
    calibration_version: "1.0.0-conformal",
    dataset_limitation_notice: "Historical data only",
    results: [
      {
        index: 1,
        valid: true,
        prediction: {
          city: "Mumbai",
          estimated_price_inr: 21000000,
          estimated_price_lakh: 210,
          estimated_price_crore: 2.1,
          estimated_price_display: "₹2.10 Cr",
          predicted_log_price: 16.86,
          estimate_interpretation: "Central estimate",
          selected_interval_level: 95,
          prediction_interval: {
            nominal_coverage_pct: 95,
            quantile_log: 0.688,
            lower_inr: 10550000,
            upper_inr: 41800000,
            lower_display: "₹1.06 Cr",
            upper_display: "₹4.18 Cr",
            width_inr: 31250000,
            is_city_conditional_guarantee: false,
          },
          all_intervals: {},
          model_name: "HistGradientBoostingRegressor",
          model_version: "1.0.0-conformal",
          calibration_version: "1.0.0-conformal",
          calibration_method: "group-max split conformal",
          warnings: {
            has_warnings: true,
            invalid_input: [],
            unsupported_category: [],
            unseen_combination: [],
            out_of_range_numeric: [],
            high_uncertainty_warning: [],
            city_uncertainty_notice: "=UNDERCOVERED Mumbai",
          },
          dataset_limitation_notice: "Historical data only",
        },
        error: null,
      },
      {
        index: 0,
        valid: false,
        prediction: null,
        error: "+BAD_ERROR_FORMULA",
      },
    ],
  };

  const outCsv = buildBatchResultsCsv(validRows, response);
  const lines = outCsv.split("\n");
  assert.equal(lines.length, 3); // header + 2 submitted rows exactly once
  assert.match(lines[1], /^3,Mumbai,750,carpet,/);
  assert.match(lines[1], /95,1\.0\.0-conformal,1\.0\.0-conformal/);
  assert.match(lines[1], /'=UNDERCOVERED Mumbai/);
  assert.match(lines[2], /^1,Pune,950,carpet,/);
  assert.match(lines[2], /failed/);
  assert.match(lines[2], /'\+BAD_ERROR_FORMULA/);
});
