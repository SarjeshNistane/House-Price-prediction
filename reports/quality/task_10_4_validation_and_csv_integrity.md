# Task 10.4 — Form Validation, CSV Parser Hardening & Batch Data Integrity

**Branch:** `task-10-production-hardening` (local only — NOT pushed or merged to `main`)  
**Previous Commit:** `8b0ea45`  
**Scope:** Align the 16-feature property-input contract across the React estimator form, RFC-4180 CSV parser/batch preview, and FastAPI/Pydantic validation layer. No UI redesign, no model/dataset edits, no conformal quantile or SHAP changes.

---

## 1. Input-Contract Audit (16 Features)

| Layer | File | Status |
|---|---|---|
| Shared Frontend Validator | `frontend/src/lib/validation.ts` (new) | Authoritative frontend 16-feature validator aligned to FastAPI/Pydantic `PropertyInput` |
| React Estimator Form | `frontend/src/App.tsx` | Delegates `validateForm()` directly to `validatePropertyFields()`; removed duplicate `parseOptionalNumber` helper |
| CSV Parser & Export | `frontend/src/lib/csv.ts` | Strict RFC-4180 parsing, header validation, formula-injection neutralization, reuses `validatePropertyFields()` |
| Batch Modal | `frontend/src/components/modals/BatchPredictionModal.tsx` | Safe `file.text()` error handling via `try/catch` |
| Backend Validation | `backend/app/schemas/` & `backend/app/routes/predict.py` | Unchanged; verified via FastAPI test suite (12/12 passed) |

### Key Enforced Rules (`validation.ts`)
- **Required fields:** `city` (`Bangalore`, `Pune`, `Mumbai`, `Nagpur`), `area_type` (`carpet`, `super`), `area_sqft` (`1`–`100,000` sq.ft., finite number).
- **Optional numeric fields (blank → `null`, never coerced to `0`):**
  - `bhk`: `0.5`–`20` in exact `0.5` increments (`Math.abs(val * 2 - Math.round(val * 2)) < 1e-9`).
  - `bathroom_num`: `0`–`20`.
  - `balcony_num`: `0`–`20`.
  - `floor_num`: `-5`–`150`.
  - `total_floors`: `1`–`150`.
  - Cross-field constraint: `floor_num <= total_floors`.
  - `parking_covered`: `0`–`10`.
- **Optional categorical fields:** `furnishing`, `transaction`, `facing`, `ownership` (blank → `"Unknown"`).
- **Binary overlooking flags (`overlooking_park`, `overlooking_pool`, `overlooking_main_road`):** strict boolean parser accepting `true/false/1/0/yes/no/y/n` (case-insensitive) or blank (`false`); rejects arbitrary invalid strings instead of silently coercing them.

---

## 2. CSV Parser & Export Hardening

- **Header validation:** Rejects duplicate normalized headers, reports all missing required headers (`city`, `area_sqft`, `area_type`) together, and rejects unknown/unsupported headers instead of silently ignoring them.
- **RFC-4180 structural validation:** Rejects illegal quotes inside unquoted fields, trailing characters after closing quotes, and row column-count mismatches.
- **Spreadsheet formula-injection protection:** Neutralizes leading whitespace/control characters followed by `=`, `+`, `-`, or `@` (`/^[\s\u0000-\u001F]*[=+\-@]/`) in exported string cells while keeping genuine finite JS `number` values numeric.
- **File read resilience:** `BatchPredictionModal.tsx` wraps `file.text()` in `try/catch` and displays a safe user-facing error if reading the uploaded file fails.

---

## 3. Architecture & Verification Notes

- **`serviceState.ts` distinction:** `frontend/src/lib/serviceState.ts` is currently a pure unit-tested state-transition module used by `frontend/tests/service_state_test.mjs`, while `frontend/src/App.tsx` manages the matching independent React states directly. No speculative refactor was performed in Task 10.4.
- **Model & Dataset Integrity:** Serving model remains `models/estateiq_v1_conformal_model.joblib` (`v1.0.0-conformal`). Raw/processed datasets, locked Task 05 artifact (`v1.0.0`), conformal quantiles, and SHAP logic remain untouched.
- **Public API Verification:** Live public Render backend verification remains **BLOCKED** because no backend is currently deployed and `VITE_API_BASE_URL` is not configured in GitHub Actions variables.

---

## 4. Files Changed

- `frontend/src/lib/validation.ts` (new)
- `frontend/src/lib/csv.ts` (modified)
- `frontend/src/components/modals/BatchPredictionModal.tsx` (modified)
- `frontend/src/App.tsx` (modified)
- `frontend/tests/validation_test.mjs` (new — 7 unit tests)
- `reports/quality/task_10_4_validation_and_csv_integrity.md` (new)

---

## 5. Regression Test Results

| Suite | Command | Result | Duration |
|---|---|---|---|
| Frontend unit tests | `node --test frontend/tests/*.mjs` | **39 / 39 passed** | `253.68 ms` |
| TypeScript check | `npm --prefix frontend run typecheck` | **Passed (0 errors)** | — |
| Production build | `npm --prefix frontend run build` | **Passed** (`dist/index.html` `0.79 kB`, CSS `42.11 kB` / `7.96 kB` gzip, JS `884.10 kB` / `253.90 kB` gzip) | `6.03 s` |
| FastAPI API tests | `python -m unittest backend/tests/test_api.py -v` | **12 / 12 passed** | `0.682 s` |
| Python ML tests | `python -m unittest discover -s tests -v` | **36 / 36 passed** | `1.425 s` |

**Total automated tests passing: 87 / 87.**

### Verification Boundaries
- Unit/API tests verify shared validation math, CSV parsing/export security, independent state transitions, and FastAPI/ML behavior against local artifacts.
- Rendered-browser E2E checks against a live public Render backend remain pending deployment and `VITE_API_BASE_URL` configuration.
