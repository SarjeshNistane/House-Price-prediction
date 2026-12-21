import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ApiError,
  classifyHttpStatus,
  extractSafeErrorMessage,
  isRetryableCategory,
} from "../src/lib/apiError.ts";

test("classifies HTTP status codes into explicit categories", () => {
  assert.equal(classifyHttpStatus(400), "HTTP_400");
  assert.equal(classifyHttpStatus(422), "HTTP_422");
  assert.equal(classifyHttpStatus(429), "HTTP_429");
  assert.equal(classifyHttpStatus(500), "HTTP_500");
  assert.equal(classifyHttpStatus(502), "HTTP_502");
  assert.equal(classifyHttpStatus(503), "HTTP_503");
  assert.equal(classifyHttpStatus(418), "UNKNOWN");
});

test("marks only transient error categories as retryable", () => {
  assert.equal(isRetryableCategory("NETWORK_ERROR"), true);
  assert.equal(isRetryableCategory("TIMEOUT"), true);
  assert.equal(isRetryableCategory("HTTP_429"), true);
  assert.equal(isRetryableCategory("HTTP_502"), true);
  assert.equal(isRetryableCategory("HTTP_503"), true);
  assert.equal(isRetryableCategory("HTTP_422"), false);
  assert.equal(isRetryableCategory("HTTP_400"), false);
  assert.equal(isRetryableCategory("NOT_CONFIGURED"), false);
  assert.equal(isRetryableCategory("CANCELLED"), false);
});

test("ApiError preserves status, endpoint, category, retryability and JSON body", () => {
  const err = new ApiError({
    status: 503,
    endpoint: "/health",
    message: "Model not ready",
    body: { api_status: "degraded", model_ready: false },
  });
  assert.equal(err.status, 503);
  assert.equal(err.endpoint, "/health");
  assert.equal(err.category, "HTTP_503");
  assert.equal(err.retryable, true);
  assert.deepEqual(err.body, { api_status: "degraded", model_ready: false });
});

test("extractSafeErrorMessage parses FastAPI message and detail formats", () => {
  assert.equal(extractSafeErrorMessage({ message: "Model unavailable" }, 503), "Model unavailable");
  assert.equal(extractSafeErrorMessage({ detail: "Batch limit exceeded" }, 413), "Batch limit exceeded");
  assert.equal(
    extractSafeErrorMessage({ detail: [{ msg: "Field required" }] }, 422),
    "Field required"
  );
  assert.equal(extractSafeErrorMessage(null, 500), "Request failed (500)");
});
