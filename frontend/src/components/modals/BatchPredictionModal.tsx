import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { BatchPredictionResponse, IntervalLevel } from "../../types/api";
import { estateApi } from "../../lib/api";
import {
  buildBatchResultsCsv,
  MAX_BATCH_RECORDS,
  MAX_CSV_FILE_BYTES,
  parseAndValidateBatchCsv,
  SAMPLE_BATCH_CSV,
  type ParsedBatchRow,
  type ParsedCsvResult,
} from "../../lib/csv";
import { formatINR } from "../../lib/format";
import { useDialogFocus } from "../../lib/useDialogFocus";

interface BatchPredictionModalProps {
  open: boolean;
  onClose: () => void;
  apiOffline: boolean;
}

export function BatchPredictionModal({ open, onClose, apiOffline }: BatchPredictionModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useDialogFocus(open, dialogRef);
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedCsvResult | null>(null);
  const [intervalLevel, setIntervalLevel] = useState<IntervalLevel>(90);
  const [dragActive, setDragActive] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<BatchPredictionResponse | null>(null);
  const [submittedRows, setSubmittedRows] = useState<ParsedBatchRow[]>([]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const clearAll = () => {
    setFileName(null);
    setParsed(null);
    setApiError(null);
    setBatchResult(null);
    setSubmittedRows([]);
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setApiError(null);
    setBatchResult(null);
    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setFileName(file.name);
      setParsed({
        rows: [],
        totalRows: 0,
        validCount: 0,
        invalidCount: 0,
        missingRequiredHeaders: [],
        fatalError: "Only .csv files are accepted.",
      });
      return;
    }
    if (file.size > MAX_CSV_FILE_BYTES) {
      setFileName(file.name);
      setParsed({
        rows: [],
        totalRows: 0,
        validCount: 0,
        invalidCount: 0,
        missingRequiredHeaders: [],
        fatalError: "File exceeds the 2 MB size limit.",
      });
      return;
    }
    try {
      const text = await file.text();
      setFileName(file.name);
      setParsed(parseAndValidateBatchCsv(text));
    } catch {
      setFileName(file.name);
      setParsed({
        rows: [],
        totalRows: 0,
        validCount: 0,
        invalidCount: 0,
        missingRequiredHeaders: [],
        fatalError: "Unable to read the selected file. Please try uploading again.",
      });
    }
  };

  const downloadTextFile = (content: string, name: string) => {
    const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async () => {
    if (!parsed || parsed.validCount === 0) return;
    const validRows = parsed.rows.filter((r) => r.property !== null);
    setIsSubmitting(true);
    setApiError(null);
    setBatchResult(null);
    setSubmittedRows(validRows);

    try {
      const payload = validRows.map((r) => r.property as unknown as Record<string, unknown>);
      const res = await estateApi.predictBatch(payload, intervalLevel);
      setBatchResult(res);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Batch prediction request failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="batch-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5"
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-white shadow-[var(--shadow-float)] focus:outline-none"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--surface-cream)] px-5 py-4 sm:px-6">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--ink-muted)]">
                  <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Batch Estimator · POST /predict/batch</span>
                </div>
                <h2 id="batch-modal-title" className="mt-0.5 font-display text-[22px] font-semibold text-[var(--ink-primary)]">
                  Batch CSV Asking-Price Estimation
                </h2>
                <p className="text-[12px] text-[var(--ink-secondary)]">
                  Up to {MAX_BATCH_RECORDS} properties · exact 16-feature schema · v1.0.0-conformal
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close batch estimator modal"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-white text-[var(--ink-primary)] hover:bg-[var(--surface-pill)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
              {/* Dropzone + template */}
              {!fileName && (
                <div>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      handleFile(e.dataTransfer.files?.[0]);
                    }}
                    className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                      dragActive
                        ? "border-[var(--accent-amber)] bg-[#FDF8F1]"
                        : "border-[var(--border-subtle)] bg-[var(--surface-pill)]"
                    }`}
                  >
                    <Upload className="h-7 w-7 text-[var(--ink-muted)]" aria-hidden="true" />
                    <p className="mt-3 font-medium text-[var(--ink-primary)]">
                      Drag and drop a CSV file here, or choose a file
                    </p>
                    <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                      Required headers: <code>city</code>, <code>area_sqft</code>, <code>area_type</code> (max {MAX_BATCH_RECORDS} rows, 2 MB).
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        className="rounded-full bg-[var(--accent-peach)] px-5 py-2 text-[13px] font-semibold text-[var(--ink-on-accent)] hover:bg-[var(--accent-amber)] cursor-pointer"
                      >
                        Select CSV File
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadTextFile(SAMPLE_BATCH_CSV, "estateiq_sample_batch.csv")}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-white px-4 py-2 text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download Sample CSV</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <input
                ref={inputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />

              {/* File summary & preview */}
              {fileName && parsed && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-cream)] px-4 py-3">
                    <div className="text-[13px]">
                      <span className="font-semibold text-[var(--ink-primary)]">{fileName}</span>
                      {!parsed.fatalError && (
                        <span className="ml-3 text-[12px] text-[var(--ink-secondary)] tabular-nums">
                          {parsed.totalRows} total ·{" "}
                          <strong className="text-[var(--semantic-pos)]">{parsed.validCount} valid</strong> ·{" "}
                          <strong className={parsed.invalidCount > 0 ? "text-[var(--semantic-err)]" : ""}>
                            {parsed.invalidCount} invalid
                          </strong>
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={clearAll}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-white px-3 py-1 text-[12px] font-medium text-[var(--ink-secondary)] hover:text-[var(--semantic-err)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>

                  {parsed.fatalError && (
                    <div role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--semantic-err)]/40 bg-[#FDF2F2] px-4 py-3 text-[13px] text-[#7A201D]">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{parsed.fatalError}</span>
                    </div>
                  )}

                  {!parsed.fatalError && !batchResult && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[12px] text-[var(--ink-secondary)]">
                          Preview (first 6 rows). Only valid rows will be submitted to <code>/predict/batch</code>.
                        </span>
                        <div className="inline-flex items-center gap-2">
                          <span className="text-[12px] text-[var(--ink-secondary)]">Interval:</span>
                          <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--surface-pill)] p-0.5">
                            {([80, 90, 95] as const).map((lvl) => (
                              <button
                                key={lvl}
                                type="button"
                                onClick={() => setIntervalLevel(lvl)}
                                className={`rounded-full px-3 py-1 text-[12px] font-semibold cursor-pointer tabular-nums ${
                                  intervalLevel === lvl
                                    ? "bg-[var(--surface-charcoal)] text-white"
                                    : "text-[var(--ink-secondary)]"
                                }`}
                              >
                                {lvl}%
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                        <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left text-[12px]">
                          <thead className="bg-[var(--surface-cream)] text-[10.5px] uppercase tracking-[0.04em] text-[var(--ink-secondary)]">
                            <tr>
                              <th className="px-3 py-2">#</th>
                              <th className="px-3 py-2">City</th>
                              <th className="px-3 py-2">Area</th>
                              <th className="px-3 py-2">Type</th>
                              <th className="px-3 py-2">BHK</th>
                              <th className="px-3 py-2">Status / Issues</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border-subtle)] bg-white tabular-nums">
                            {parsed.rows.slice(0, 6).map((r) => (
                              <tr key={r.rowNumber}>
                                <td className="px-3 py-2">{r.rowNumber}</td>
                                <td className="px-3 py-2 font-medium">{r.raw.city || "—"}</td>
                                <td className="px-3 py-2">{r.raw.area_sqft || "—"}</td>
                                <td className="px-3 py-2">{r.raw.area_type || "—"}</td>
                                <td className="px-3 py-2">{r.raw.bhk || "Imputed"}</td>
                                <td className="px-3 py-2">
                                  {r.property ? (
                                    <span className="inline-flex items-center gap-1 text-[var(--semantic-pos)] font-medium">
                                      <CheckCircle2 className="h-3.5 w-3.5" /> Valid
                                    </span>
                                  ) : (
                                    <span className="text-[var(--semantic-err)]">{r.errors.join("; ")}</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              )}

              {apiError && (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--semantic-err)]/40 bg-[#FDF2F2] px-4 py-3 text-[13px] text-[#7A201D]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{apiError}</span>
                </div>
              )}

              {/* Results Table */}
              {batchResult && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-cream)] px-4 py-3 text-[12.5px]">
                    <div className="tabular-nums">
                      Processed <strong>{batchResult.total_records}</strong> ·{" "}
                      <strong className="text-[var(--semantic-pos)]">{batchResult.valid_count} succeeded</strong> ·{" "}
                      <strong>{batchResult.invalid_count} failed</strong> ·{" "}
                      Model <code>{batchResult.model_version}</code> ({batchResult.selected_interval_level}% interval)
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          buildBatchResultsCsv(submittedRows, batchResult),
                          "estateiq_batch_predictions.csv"
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-charcoal)] px-4 py-1.5 text-[12px] font-semibold text-white hover:opacity-90 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download Results CSV</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                    <table className="min-w-full divide-y divide-[var(--border-subtle)] text-left text-[12px]">
                      <thead className="bg-[var(--surface-cream)] text-[10.5px] uppercase tracking-[0.04em] text-[var(--ink-secondary)]">
                        <tr>
                          <th className="px-3 py-2">Row</th>
                          <th className="px-3 py-2">City</th>
                          <th className="px-3 py-2 text-right">Area</th>
                          <th className="px-3 py-2 text-right">Estimate</th>
                          <th className="px-3 py-2 text-right">Lower</th>
                          <th className="px-3 py-2 text-right">Upper</th>
                          <th className="px-3 py-2">Warnings / Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] bg-white tabular-nums">
                        {batchResult.results.map((r) => {
                          const src = submittedRows[r.index];
                          const pred = r.prediction;
                          const cityWarn =
                            pred?.city === "Mumbai"
                              ? "Mumbai undercoverage (77.6% at 90%)"
                              : pred?.city === "Nagpur"
                                ? "Nagpur low-sample (R²=0.176)"
                                : pred?.warnings.out_of_range_numeric.length
                                  ? "Out-of-range input"
                                  : "";
                          return (
                            <tr key={r.index}>
                              <td className="px-3 py-2">{src?.rowNumber ?? r.index + 1}</td>
                              <td className="px-3 py-2 font-medium">{src?.property?.city ?? "—"}</td>
                              <td className="px-3 py-2 text-right">{src?.property?.area_sqft ?? "—"}</td>
                              <td className="px-3 py-2 text-right font-semibold">
                                {pred ? formatINR(pred.estimated_price_inr) : "—"}
                              </td>
                              <td className="px-3 py-2 text-right">
                                {pred ? pred.prediction_interval.lower_display : "—"}
                              </td>
                              <td className="px-3 py-2 text-right">
                                {pred ? pred.prediction_interval.upper_display : "—"}
                              </td>
                              <td className="px-3 py-2">
                                {!r.valid ? (
                                  <span className="text-[var(--semantic-err)]">{r.error}</span>
                                ) : cityWarn ? (
                                  <span className="inline-flex items-center gap-1 text-[#7C4711]">
                                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-warn)]" />
                                    {cityWarn}
                                  </span>
                                ) : (
                                  <span className="text-[var(--semantic-pos)]">OK</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Footer actions */}
            <div className="flex items-center justify-end gap-3 border-t border-[var(--border-subtle)] bg-[var(--surface-cream)] px-5 py-3.5 sm:px-6">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[var(--border-subtle)] bg-white px-4 py-2 text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
              >
                Close
              </button>
              {parsed && !parsed.fatalError && !batchResult && (
                <button
                  type="button"
                  disabled={parsed.validCount === 0 || isSubmitting || apiOffline}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-peach)] px-5 py-2 text-[13px] font-semibold text-[var(--ink-on-accent)] hover:bg-[var(--accent-amber)] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Processing…</span>
                    </>
                  ) : (
                    <span>Run Batch ({parsed.validCount} valid rows)</span>
                  )}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
