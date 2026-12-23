import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const apiTs = readFileSync(new URL("../src/lib/api.ts", import.meta.url), "utf8");
const appTsx = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const resultsTsx = readFileSync(
  new URL("../src/components/results/ResultsSection.tsx", import.meta.url),
  "utf8"
);
const viteConfig = readFileSync(new URL("../vite.config.ts", import.meta.url), "utf8");

test("secondary analytics endpoints use cold-start-safe 75s timeouts matching health", () => {
  for (const key of ["health", "metadata", "marketSummary", "performance"]) {
    assert.match(apiTs, new RegExp(`${key}:\\s*75_000`), `${key} timeout should be 75_000 ms`);
  }
});

test("App.tsx deduplicates in-flight health checks and removes blind 2.5s retry", () => {
  assert.match(appTsx, /healthInFlightRef/);
  assert.match(appTsx, /checkHealthOnce/);
  assert.doesNotMatch(appTsx, /2500/);
  assert.match(appTsx, /await checkHealthOnce\(controller\.signal\)/);
  assert.match(appTsx, /await loadSecondaryData\(\)/);
});

test("heavy secondary components and SHAP chart are lazy-loaded", () => {
  for (const name of ["MarketExplorer", "PerformanceTabs", "ArchitectureGallery", "BatchPredictionModal"]) {
    assert.match(appTsx, new RegExp(`const ${name} = lazy\\(`));
  }
  assert.match(resultsTsx, /const ShapContributionChart = lazy\(/);
  assert.match(viteConfig, /"vendor-recharts":\s*\["recharts"\]/);
  assert.match(viteConfig, /"vendor-motion":\s*\["framer-motion"\]/);
});
