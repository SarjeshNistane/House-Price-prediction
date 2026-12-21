import assert from "node:assert/strict";
import { test } from "node:test";
import {
  escapeCsvCell,
  parseAndValidateBatchCsv,
  parseCsvMatrix,
  SAMPLE_BATCH_CSV,
} from "../src/lib/csv.ts";

test("parses valid sample CSV cleanly", () => {
  const res = parseAndValidateBatchCsv(SAMPLE_BATCH_CSV);
  assert.equal(res.fatalError, null);
  assert.equal(res.totalRows, 4);
  assert.equal(res.validCount, 4);
  assert.equal(res.invalidCount, 0);
  assert.equal(res.rows[0].property?.city, "Pune");
});

test("rejects empty CSV", () => {
  const res = parseAndValidateBatchCsv("   \n  ");
  assert.ok(res.fatalError);
});

test("rejects malformed CSV with unclosed quotes", () => {
  const res = parseAndValidateBatchCsv('city,area_sqft,area_type\n"Pune,950,carpet');
  assert.match(res.fatalError ?? "", /unclosed/i);
});

test("rejects missing required headers", () => {
  const res = parseAndValidateBatchCsv("city,bhk\nPune,2");
  assert.deepEqual(res.missingRequiredHeaders, ["area_sqft", "area_type"]);
});

test("handles quoted fields, escaped quotes, and commas inside quotes", () => {
  const csv = 'city,area_sqft,area_type,facing\n"Pune",950,"carpet","North, ""East"""';
  const m = parseCsvMatrix(csv);
  assert.equal(m[1][3], 'North, "East"');
});

test("preserves blank optional numeric fields as null (never zero)", () => {
  const csv = "city,area_sqft,area_type,bhk,bathroom_num,parking_covered\nMumbai,800,carpet,,,";
  const res = parseAndValidateBatchCsv(csv);
  assert.equal(res.validCount, 1);
  assert.equal(res.rows[0].property?.bhk, null);
  assert.equal(res.rows[0].property?.bathroom_num, null);
  assert.equal(res.rows[0].property?.parking_covered, null);
});

test("flags invalid rows (unsupported city, negative area, floor > total_floors)", () => {
  const csv = [
    "city,area_sqft,area_type,floor_num,total_floors",
    "Chennai,900,carpet,2,5",
    "Pune,-50,carpet,1,5",
    "Bangalore,1100,super,10,5",
  ].join("\n");
  const res = parseAndValidateBatchCsv(csv);
  assert.equal(res.totalRows, 3);
  assert.equal(res.validCount, 0);
  assert.equal(res.invalidCount, 3);
});

test("rejects CSV exceeding 200 rows", () => {
  const lines = ["city,area_sqft,area_type"];
  for (let i = 0; i < 201; i++) lines.push("Pune,900,carpet");
  const res = parseAndValidateBatchCsv(lines.join("\n"));
  assert.match(res.fatalError ?? "", /200/);
});

test("neutralizes spreadsheet formula injection on CSV export", () => {
  assert.equal(escapeCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(escapeCsvCell("+cmd|' /C calc'!A0"), "'+cmd|' /C calc'!A0");
  assert.equal(escapeCsvCell("@evil"), "'@evil");
  assert.equal(escapeCsvCell("-10"), "'-10");
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
});
