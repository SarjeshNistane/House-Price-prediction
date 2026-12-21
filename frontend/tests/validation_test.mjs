import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isValidHalfIncrement,
  parseStrictBoolean,
  validatePropertyFields,
} from "../src/lib/validation.ts";
import { escapeCsvCell, parseAndValidateBatchCsv } from "../src/lib/csv.ts";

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
