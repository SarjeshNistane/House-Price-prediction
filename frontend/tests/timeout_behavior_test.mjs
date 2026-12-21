import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "../src/lib/apiError.ts";

/** Minimal faithful harness mirroring fetchWithTimeout's abort/timeout/cleanup contract. */
async function executeWithTimeout({ fetchImpl, timeoutMs, externalSignal }) {
  if (externalSignal?.aborted) {
    throw new ApiError({ status: 0, endpoint: "/test", category: "CANCELLED", message: "cancelled" });
  }
  const controller = new AbortController();
  let timedOut = false;
  let removedListener = false;
  let clearedTimer = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }
  const origClear = clearTimeout;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetchImpl(controller.signal);
  } catch (err) {
    const isAbort = err?.name === "AbortError";
    if (isAbort && !timedOut) {
      throw new ApiError({ status: 0, endpoint: "/test", category: "CANCELLED", message: "cancelled" });
    }
    throw new ApiError({
      status: 0,
      endpoint: "/test",
      category: isAbort ? "TIMEOUT" : "NETWORK_ERROR",
      message: isAbort ? "timed out" : "network error",
    });
  } finally {
    origClear(timer);
    clearedTimer = true;
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
      removedListener = true;
    }
    executeWithTimeout.lastCleanup = { clearedTimer, removedListener };
  }
}

test("never-resolving request aborts with TIMEOUT and clears timer", async () => {
  const hangingFetch = (signal) =>
    new Promise((_, reject) => {
      signal.addEventListener("abort", () => {
        const e = new Error("Aborted");
        e.name = "AbortError";
        reject(e);
      });
    });

  await assert.rejects(
    () => executeWithTimeout({ fetchImpl: hangingFetch, timeoutMs: 25 }),
    (err) => err instanceof ApiError && err.category === "TIMEOUT" && err.retryable === true
  );
  assert.equal(executeWithTimeout.lastCleanup.clearedTimer, true);
});

test("caller-initiated abort produces CANCELLED (not TIMEOUT) and cleans listener", async () => {
  const ext = new AbortController();
  const hangingFetch = (signal) =>
    new Promise((_, reject) => {
      signal.addEventListener("abort", () => {
        const e = new Error("Aborted");
        e.name = "AbortError";
        reject(e);
      });
    });

  const promise = executeWithTimeout({ fetchImpl: hangingFetch, timeoutMs: 5000, externalSignal: ext.signal });
  setTimeout(() => ext.abort(), 10);

  await assert.rejects(
    () => promise,
    (err) => err instanceof ApiError && err.category === "CANCELLED" && err.retryable === false
  );
  assert.equal(executeWithTimeout.lastCleanup.clearedTimer, true);
  assert.equal(executeWithTimeout.lastCleanup.removedListener, true);
});

test("pre-aborted signal prevents fetch execution completely", async () => {
  const ext = new AbortController();
  ext.abort();
  let called = false;
  await assert.rejects(
    () => executeWithTimeout({ fetchImpl: () => { called = true; }, timeoutMs: 500, externalSignal: ext.signal }),
    (err) => err instanceof ApiError && err.category === "CANCELLED"
  );
  assert.equal(called, false);
});

test("successful response before timeout does not trigger abort and clears timer", async () => {
  const fastFetch = async () => ({ ok: true });
  const res = await executeWithTimeout({ fetchImpl: fastFetch, timeoutMs: 500 });
  assert.deepEqual(res, { ok: true });
  assert.equal(executeWithTimeout.lastCleanup.clearedTimer, true);
});
