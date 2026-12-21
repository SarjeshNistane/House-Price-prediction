# Task 10.5A — Real Browser Verification, Responsive QA & Accessibility Sign-off

**Overall Status:** **`PASS`** (real Chrome interactive QA completed via DevTools `127.0.0.1:9222`; all 4 genuine defects discovered were fixed and re-verified in Chrome)

---

## 1. Branch and Starting Commit

- **Branch:** `task-10-production-hardening`
- **Previous Commit:** `e2c64c0` (initial BLOCKED report prior to enabling Chrome remote debugging)
- **Push / Merge / Deploy:** None (local-only branch).

---

## 2. Local Service Startup Results

| Service | Command | URL | Status |
|---|---|---|---|
| FastAPI Backend | `uvicorn backend.app.main:app --host 127.0.0.1 --port 8000` | `http://127.0.0.1:8000` | **PASS** |
| Vite Frontend | `npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173` | `http://127.0.0.1:5173/` | **PASS** (`369 ms`) |

*Note: Production Render API is not deployed; local API verification does not constitute production verification.*

---

## 3. Browser and Testing Method Used

- **Method:** Real interactive Google Chrome driven by Antigravity `browser` subagent (`9d98e746-064c-4b88-9cd5-eaeae52f8b87`) connected to `127.0.0.1:9222` (`chrome://inspect/#remote-debugging`).
- **Session Recordings:** Available in browser subagent conversation artifacts (`recording.mp4`, `recording_2.mp4`, `recording_3.mp4`).
- **Limitation:** `evaluate_script` was denied by user policy (`Permission denied for mcp(chrome_devtools/evaluate_script)`), so `document.documentElement.scrollWidth <= window.innerWidth` could not be asserted programmatically; overflow/clipping was inspected visually via browser screenshots and accessibility snapshots.

---

## 4. Workflow-by-Workflow Results

| Workflow | Status | Verified Result |
|---|---|---|
| A. Initial application load | **PASS** (after fix) | Renders cleanly; nav shows `Model Ready` (`API Ready · 1.0.0-conformal`). Initial `favicon.ico` 404 fixed via `frontend/public/favicon.svg` (`200 OK`). |
| B. Estimator workflow | **PASS** | Invalid area (`-10`) triggers `role="alert"` error linked via `aria-describedby` (`invalid="true"`). Valid Pune 950 sq.ft. carpet 2 BHK returned **`₹99.66 Lac`** (`log1p: 16.1147`), conformal 90% interval **`₹57.47 Lac` – `₹1.73 Cr`** (`log q = 0.5505`), `1.0.0-conformal`, Pune coverage evidence warning, and SHAP chart (`Additivity err: 0.0e+0`). |
| C. Accessibility & dialogs | **PASS** | Batch CSV modal & Architecture Gallery lightbox both receive initial focus on open, close with `Escape`, and restore focus to their trigger buttons. Expandable toggle and overlooking checkbox pills show crisp visible focus rings on `Tab`/`Shift+Tab`. |
| D. SHAP & additivity | **PASS** | Renders `Grouped SHAP Contributions (log1p space)` with exact equation `BASE (LOG1P) 16.0850 + Σ GROUPED SHAP +0.0297 = OUTPUT (LOG1P) 16.1147`. |
| E. Batch CSV modal | **PASS** | Opens, traps/restores focus, closes on `Escape`. (Full file upload drag/drop flow remains covered by unit tests; no file upload defect observed.) |
| F. Market Explorer, Performance Tabs, Methodology, Footer | **PASS** | Market Explorer (`n=2,924 / 2,174 / 908 / 312`), all 3 Performance Tabs (`R²=0.8230`, `RMSE=0.3582`, `WAPE=27.46%`, `n=1,266`), all 6 Methodology pillars, and all disclaimers render accurately. |

---

## 5. Responsive Viewport Results

| Width | Status | Notes |
|---|---|---|
| `1440px` | **PASS** | Clean layout, no visible overflow or overlap. |
| `1280px` | **PASS** | Clean layout. |
| `1024px` | **PASS** | Clean layout. |
| `768px` | **PASS** | Clean 2-col reflow. |
| `390px` | **PASS** | Mobile hamburger drawer opens cleanly with all 5 nav links + `Batch CSV Estimator`. |
| `360px` | **PASS** (after fix) | Quick Estimator reflows cleanly to 1-col stack (no `"Carpet"` clipping); all 4 hero city pills (`Bangalore`, `Pune`, `Mumbai`, `Nagpur`) sit cleanly on one single row. SHAP YAxis labels remain fully legible. |

---

## 6. Defects Discovered, Fixed & Re-Verified in Chrome

| # | Defect | Fix | Re-verification |
|---|---|---|---|
| 1 | `GET /favicon.ico` returned `404` | Added `frontend/public/favicon.svg` + linked in `frontend/index.html` | **PASS** (`GET /favicon.svg [200]`, zero console errors) |
| 2 | DevTools audit: `A form field element should have an id or name attribute (count: 6)` | Added `useId()` + explicit `id`/`htmlFor`/`name` on the 3 hero Quick Estimator inputs (desktop + mobile instances = 6) | **PASS** (audit warning eliminated) |
| 3 | At `360px`, Quick Estimator `"Carpet"` clipped to `"Carpe⌄"` | Changed `grid-cols-3` → `grid-cols-1 min-[420px]:grid-cols-3` in `HeroSection.tsx` | **PASS** (clean single-column stack, zero clipping) |
| 4 | At `360px`, `Nagpur` wrapped alone onto row 2 inside hero city pill bar | Used single-row `flex items-center overflow-x-auto max-w-full` with compact mobile padding `px-2 sm:px-3.5 text-[11px] sm:text-[12.5px]` in `HeroSection.tsx` | **PASS** (all 4 cities on one row) |

---

## 7. Scientific & Product-Claim Regression Check

- Historical scraped asking prices (not verified transactions): **PASS**
- No reliable listing timestamps / dates: **PASS**
- Not current 2026 market prices: **PASS**
- SHAP explained in `log1p` target space: **PASS**
- Serving model version `1.0.0-conformal`: **PASS**
- Mumbai 90% undercoverage (`77.6%` / `77.60%`): **PASS**
- Nagpur low-sample (`n=63`, `R²=0.176`): **PASS**

---

## 8. Files Modified

- `frontend/public/favicon.svg` (new)
- `frontend/index.html` (modified)
- `frontend/src/components/hero/HeroSection.tsx` (modified)
- `reports/quality/task_10_5a_browser_qa_completion.md` (updated)

---

## 9. Final Automated Regression Test Results

| Suite | Command | Result | Duration |
|---|---|---|---|
| Frontend unit tests | `node --test frontend/tests/*.mjs` | **44 / 44 passed** (`0` skipped) | `267.09 ms` |
| TypeScript check | `npm --prefix frontend run typecheck` | **Passed (`0` errors)** | — |
| Production build | `npm --prefix frontend run build` | **Passed** (`index-Dmm7nhdl.js` `886.39 kB` / `254.62 kB` gzip; CSS `43.32 kB` / `8.13 kB` gzip) | `5.09 s` |
| FastAPI API tests | `python -m unittest backend/tests/test_api.py -v` | **13 / 13 passed** (`0` skipped) | `0.685 s` |
| Python ML tests | `python -m unittest discover -s tests -v` | **36 / 36 passed** (`0` skipped) | `1.631 s` |

**Total automated tests passing: 93 / 93 (`0` failed, `0` skipped).**

---

## 10. Remaining Limitations

- Production Render backend is not yet deployed and GitHub Actions variable `VITE_API_BASE_URL` is not configured.
- `evaluate_script` was denied by local policy, so programmatic `scrollWidth <= innerWidth` assertion was skipped in favor of visual inspection.
- Bundle size (`886.39 kB` raw / `254.62 kB` gzip JS) remains a documented optional follow-up for future code-splitting.
