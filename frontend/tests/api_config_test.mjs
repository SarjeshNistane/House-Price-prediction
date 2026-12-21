import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveApiConfig, UNCONFIGURED_API_MESSAGE } from "../src/lib/apiConfig.ts";

test("dev mode allows /api proxy fallback when VITE_API_BASE_URL is empty", () => {
  const cfg = resolveApiConfig({ isDev: true, rawBaseUrl: "" });
  assert.equal(cfg.mode, "dev-proxy");
  assert.equal(cfg.isConfigured, true);
  assert.equal(cfg.baseUrl, "/api");
  assert.equal(cfg.docsUrl, "/api/docs");
  assert.equal(cfg.errorMessage, null);
});

test("production mode refuses silent /api fallback when VITE_API_BASE_URL is missing", () => {
  const cfg = resolveApiConfig({ isDev: false, rawBaseUrl: "" });
  assert.equal(cfg.mode, "unconfigured");
  assert.equal(cfg.isConfigured, false);
  assert.equal(cfg.baseUrl, null);
  assert.equal(cfg.docsUrl, null);
  assert.equal(cfg.errorMessage, UNCONFIGURED_API_MESSAGE);
});

test("production mode rejects non-HTTPS or malformed URLs", () => {
  for (const bad of ["http://example.com", "not-a-url", "/api", "ftp://example.com"]) {
    const cfg = resolveApiConfig({ isDev: false, rawBaseUrl: bad });
    assert.equal(cfg.isConfigured, false, `Should reject ${bad}`);
    assert.equal(cfg.docsUrl, null);
  }
});

test("production mode accepts valid HTTPS URL and strips trailing slashes", () => {
  const cfg = resolveApiConfig({ isDev: false, rawBaseUrl: "https://estateiq-api.onrender.com///" });
  assert.equal(cfg.mode, "configured");
  assert.equal(cfg.isConfigured, true);
  assert.equal(cfg.baseUrl, "https://estateiq-api.onrender.com");
  assert.equal(cfg.docsUrl, "https://estateiq-api.onrender.com/docs");
  assert.equal(cfg.errorMessage, null);
});
