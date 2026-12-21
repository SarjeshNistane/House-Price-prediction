import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const apiSource = readFileSync(resolve(import.meta.dirname, "../src/lib/api.ts"), "utf8");

test("centralized API_TIMEOUTS matrix matches required values", () => {
  const expected = {
    health: "75_000",
    healthLive: "15_000",
    healthReady: "75_000",
    metadata: "20_000",
    marketSummary: "20_000",
    performance: "20_000",
    predict: "45_000",
    explain: "45_000",
    predictBatch: "90_000",
  };
  for (const [key, val] of Object.entries(expected)) {
    assert.match(apiSource, new RegExp(`${key}:\\s*${val}`), `Missing timeout ${key}: ${val}`);
  }
});

test("api.ts handles pre-aborted signals, listener cleanup, and timer clearing", () => {
  assert.match(apiSource, /externalSignal\?\.aborted/);
  assert.match(apiSource, /category:\s*"CANCELLED"/);
  assert.match(apiSource, /clearTimeout\(timer\)/);
  assert.match(apiSource, /removeEventListener\("abort",\s*onExternalAbort\)/);
  assert.match(apiSource, /timedOut\s*=\s*true/);
});
