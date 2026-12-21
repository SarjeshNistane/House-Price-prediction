# Task 10.4A — Input Contract, CSV Limits & Batch Response Acceptance Verification

**Branch:** `task-10-production-hardening` (local only — NOT pushed or merged to `main`)  
**Previous Commit:** `ff38ab7`  
**Scope:** End-to-end acceptance verification of frontend validation (`validation.ts`), strict RFC-4180 CSV parsing/export (`csv.ts`), batch limits (`BatchPredictionModal.tsx`), FastAPI/Pydantic validation (`PropertyInput`), and batch response mapping.

---

## 1. Frontend vs. Backend 16-Feature Schema Comparison

| Field | Frontend (`validation.ts`) | Backend (`PropertyInput`) | Agreement |
|---|---|---|---|
| `city` | Required; `Bangalore`, `Pune`, `Mumbai`, `Nagpur` | Required; `Literal["Bangalore", "Pune", "Mumbai", "Nagpur"]` (`.strip().title()`) | Exact match |
| `area_type` | Required; `carpet`, `super` | Required; `Literal["carpet", "super"]` (`.strip().lower()`) | Exact match |
| `area_sqft` | Required; finite, `> 0` and `<= 100000` | Required; `gt=0, le=100000` | Exact match |
| `bhk` | Optional (`null`); `0.5`–`20` in `0.5` increments | Optional (`None`); `gt=0, le=20` | **Documented difference:** frontend enforces the Studio `0.5` minimum and `0.5` step convention; backend remains authoritative with `gt=0, le=20` |
| `bathroom_num` | Optional (`null`); `0`–`20` | Optional (`None`); `ge=0, le=20` | Exact match |
| `balcony_num` | Optional (`null`); `0`–`20` | Optional (`None`); `ge=0, le=20` | Exact match |
| `floor_num` | Optional (`null`); `-5`–`150` | Optional (`None`); `ge=-5, le=150` | Exact match |
| `total_floors` | Optional (`null`); `1`–`150` | Optional (`None`); `ge=1, le=150` | Exact match |
| `floor_num <= total_floors` | Enforced when both present | Enforced via `@model_validator` | Exact match |
| `parking_covered` | Optional (`null`); `0`–`10` | Optional (`None`); `ge=0, le=10` | Exact match |
| `overlooking_park/pool/main_road` | Strict boolean (`true/false/1/0/yes/no/y/n` or blank → `false`) | Pydantic `bool` (rejects invalid strings such as `"maybe"`) | Consistent strictness |
| `furnishing`, `transaction`, `facing`, `ownership` | Optional; blank → `"Unknown"` | Optional; default `"Unknown"`, `min_length=1, max_length=60` | Consistent |

---

## 2. Pydantic Boundary-Test Results & Real Defect Fixed

Added `test_property_input_boundary_contracts` in `backend/tests/test_api.py` covering:
1. Valid BHK values (`0.5`, `1.0`, `1.5`, `2.0`, `20.0`) — **passed**.
2. BHK below minimum (`0`, `-1`) — raises `ValidationError`.
3. BHK above maximum (`20.5`) — raises `ValidationError`.
4. Fractional BHK outside `0.5` step (`1.2`) — accepted by backend (`gt=0, le=20`).
5. Optional `None` numeric fields — accepted and preserved as `None`.
6. **Non-finite floats (`NaN`, `Infinity`, `-Infinity`) — REAL DEFECT CAUGHT & FIXED:**
   - Prior to this task, FastAPI's default `RequestValidationError` handler crashed with **HTTP 500 `ValueError: Out of range float values are not JSON compliant`** when serializing `NaN`/`Infinity` inside `exc.errors()`.
   - Added a minimal `RequestValidationError` handler in `backend/app/core/exceptions.py` with `_sanitize_non_finite()` so all three (`NaN`, `Infinity`, `-Infinity`) now safely return **HTTP 422**.
7. `floor_num > total_floors` (`15 > 10`) — raises `ValidationError`.
8. Invalid categorical values (`city="Delhi"`, `area_type="builtup"`) — raises `ValidationError`.
9. Invalid boolean representation (`overlooking_park="maybe"`) — raises `ValidationError`.
10. Missing required fields (`city`, `area_type`, `area_sqft`) — raises `ValidationError`.

---

## 3. 2 MB File-Size Limit Verification

- `MAX_CSV_FILE_BYTES` is explicitly `2 * 1024 * 1024` (2 MB), verified by unit test in `frontend/tests/validation_test.mjs`.
- `BatchPredictionModal.tsx` checks `file.size > MAX_CSV_FILE_BYTES` before reading file contents and rejects oversized uploads with `"File exceeds the 2 MB size limit."` while accepting files at exact limit (`<= 2 MB`).

---

## 4. 200-Record Limit Verification

- `MAX_BATCH_RECORDS = 200`, enforced in `parseAndValidateBatchCsv()` on `dataRows.length` (**all non-empty parsed source data rows**, not just valid rows).
- Verified with automated tests:
  - `100 valid + 100 invalid = 200` non-empty rows → **accepted**.
  - `100 valid + 101 invalid = 201` non-empty rows → **rejected** with limit error.
  - `200` non-empty rows plus blank lines → **accepted** (completely blank lines are excluded by `rows.filter((r) => r.some((cell) => cell.trim().length > 0))`).

---

## 5. Zero-Valid-Row Behavior

- Verified that when all rows fail validation (`validCount === 0`, `fatalError === null`), row-level errors are still returned for preview.
- In `BatchPredictionModal.tsx`, the submit button is disabled (`parsed.validCount === 0`) and `handleSubmit()` returns early so zero-valid-row batches cannot be sent to `/predict/batch`.

---

## 6. Malformed CSV & Strict Parser Test Coverage

Verified in `frontend/tests/validation_test.mjs`:
- Duplicate normalized headers (e.g., `city, City `).
- All missing required headers reported together (`city, area_sqft, area_type`).
- Unknown/unsupported headers rejected (e.g., `locality`).
- Header casing and leading/trailing whitespace normalization.
- UTF-8 BOM (`\uFEFF`), CRLF (`\r\n`), and LF (`\n`).
- Quoted commas, escaped double quotes (`""`), and embedded line breaks inside quoted fields.
- Unclosed quotes rejected.
- Illegal quotes inside unquoted fields rejected.
- Trailing characters immediately after closing quotes rejected.
- Row-level column-count mismatches (missing columns & extra columns) flagged without shifting cells.
- File read failures handled safely via `try/catch` around `file.text()` in `BatchPredictionModal.tsx`.

---

## 7. Formula-Injection Protection Results

- Strategy in `escapeCsvCell()` (`frontend/src/lib/csv.ts`):
  - Preserves genuine finite JS `number` values untouched (e.g., `8500000`, `-10`).
  - Neutralizes any string matching `/^[\s\u0000-\u001F]*[=+\-@]/` by prefixing a single quote (`'`), independent of CSV quoting.
  - Applies RFC-4180 double-quoting and quote doubling for `,`, `"`, `\n`, and `\r`.
- Verified dangerous strings: `=1+1`, `  =SUM(A1:A2)`, `\t+cmd|' /C calc'!A0`, `\r\n@SUM(A1:A2)`, `-1+2`, `@SUM(A1:A2)`, `\x00=1+1`, `\r=1+1`, `\n-1+2`, string `"-10"`.
- Verified applied across all exported text fields including city, categoricals, warning messages, and error messages.
- Verified ordinary text (`"Ordinary text"`) and CSV escaping (`a,"b"`) remain intact.

---

## 8. Batch Response-Mapping & Original Row-Number Preservation

- `backend/app/services/prediction_service.py` iterates `for idx, item in enumerate(raw_items):` and assigns `BatchItemResult(index=idx, ...)`.
- `buildBatchResultsCsv()` and `BatchPredictionModal.tsx` both look up source rows via **`validRows[res.index]` / `submittedRows[r.index]`** — not array position — so out-of-order responses still map accurately.
- Automated test verified:
  - Input rows: Row 1 valid (`Pune`), Row 2 invalid (`Chennai`, skipped before API), Row 3 valid (`Mumbai`).
  - Out-of-order simulated backend response (`index: 1` returned before `index: 0`, with partial failure on `index: 0`, warning formula on `index: 1`, and `interval_level=95`).
  - Output CSV contained header + 2 submitted rows exactly once, preserved original CSV row numbers (`3` and `1`), retained model/calibration versions (`1.0.0-conformal`), preserved interval (`95`), retained warnings, and neutralized formula prefixes in both warnings and errors.
- On failed/timed-out requests, `BatchPredictionModal.tsx` sets `apiError` without clearing `fileName`, `parsed`, or `intervalLevel`, preserving the uploaded file and preview.

---

## 9. Files Modified

- `backend/app/core/exceptions.py` — added `RequestValidationError` handler with `_sanitize_non_finite()` (fixes HTTP 500 on `NaN`/`Infinity` JSON payloads).
- `backend/tests/test_api.py` — added `test_property_input_boundary_contracts` (10 boundary checks).
- `frontend/tests/validation_test.mjs` — added 5 new acceptance test blocks (total 12 tests in file).
- `reports/quality/task_10_4a_input_and_batch_acceptance.md` (new).

---

## 10. Complete Regression Test Results

| Suite | Command | Result | Duration |
|---|---|---|---|
| Frontend unit tests | `node --test frontend/tests/*.mjs` | **44 / 44 passed** (`0` skipped) | `247.63 ms` |
| TypeScript check | `npm --prefix frontend run typecheck` | **Passed (`0` errors)** | — |
| Production build | `npm --prefix frontend run build` | **Passed** (`index-CWVanFQ5.js` `884.10 kB` / `253.90 kB` gzip; CSS `42.11 kB` / `7.96 kB` gzip) | `4.86 s` |
| FastAPI API tests | `python -m unittest backend/tests/test_api.py -v` | **13 / 13 passed** (`0` skipped) | `0.666 s` |
| Python ML tests | `python -m unittest discover -s tests -v` | **36 / 36 passed** (`0` skipped) | `1.278 s` |

**Total automated tests passing: 93 / 93 (`0` failed, `0` skipped).**

---

## 11. Remaining Limitations

- **Live public Render API verification remains BLOCKED** because the backend is not yet deployed and `VITE_API_BASE_URL` is not configured in GitHub Actions variables.
- **Minor documented schema strictness gap:** Frontend enforces `bhk >= 0.5` in `0.5` increments; backend `PropertyInput` enforces `gt=0, le=20`. Backend remains authoritative.
- **No rendered-browser E2E test** was run against a live public backend in this stage.
- **Unchanged assets:** UI design, tokens, datasets, model artifacts (`v1.0.0` and `v1.0.0-conformal`), conformal quantiles, and SHAP logic remain untouched.
