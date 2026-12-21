import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, ChevronUp, Loader2, Sparkles } from "lucide-react";
import type { AreaType, IntervalLevel, MetadataResponse, SupportedCity } from "../../types/api";
import { FALLBACK_CATEGORIES } from "../../lib/featureLabels";

export interface EstimatorFormValues {
  city: SupportedCity;
  area_sqft: string;
  area_type: AreaType;
  bhk: string;
  bathroom_num: string;
  balcony_num: string;
  floor_num: string;
  total_floors: string;
  parking_covered: string;
  furnishing: string;
  transaction: string;
  facing: string;
  ownership: string;
  overlooking_park: boolean;
  overlooking_pool: boolean;
  overlooking_main_road: boolean;
}

export interface EstimatorFormErrors {
  area_sqft?: string;
  bhk?: string;
  bathroom_num?: string;
  balcony_num?: string;
  floor_num?: string;
  total_floors?: string;
  parking_covered?: string;
}

interface FullEstimatorFormProps {
  values: EstimatorFormValues;
  onChange: <K extends keyof EstimatorFormValues>(key: K, val: EstimatorFormValues[K]) => void;
  intervalLevel: IntervalLevel;
  onChangeIntervalLevel: (lvl: IntervalLevel) => void;
  metadata: MetadataResponse | null;
  metadataError?: string | null;
  metadataRetrying?: boolean;
  onRetryMetadata?: () => void;
  errors: EstimatorFormErrors;
  isSubmitting: boolean;
  apiOffline: boolean;
  onSubmit: () => void;
}

const CITIES: SupportedCity[] = ["Bangalore", "Pune", "Mumbai", "Nagpur"];
const INTERVAL_LEVELS: IntervalLevel[] = [80, 90, 95];

export function FullEstimatorForm({
  values,
  onChange,
  intervalLevel,
  onChangeIntervalLevel,
  metadata,
  metadataError,
  metadataRetrying = false,
  onRetryMetadata,
  errors,
  isSubmitting,
  apiOffline,
  onSubmit,
}: FullEstimatorFormProps) {
  const [expanded, setExpanded] = useState(true);

  const cats = {
    furnishing: metadata?.known_categories?.furnishing?.length
      ? metadata.known_categories.furnishing
      : FALLBACK_CATEGORIES.furnishing,
    transaction: metadata?.known_categories?.transaction?.length
      ? metadata.known_categories.transaction
      : FALLBACK_CATEGORIES.transaction,
    facing: metadata?.known_categories?.facing?.length
      ? metadata.known_categories.facing
      : FALLBACK_CATEGORIES.facing,
    ownership: metadata?.known_categories?.ownership?.length
      ? metadata.known_categories.ownership
      : FALLBACK_CATEGORIES.ownership,
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      noValidate
      className="mx-auto w-full max-w-[1440px] rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-white p-6 sm:p-8 lg:p-9"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <span className="text-[12px] font-medium uppercase tracking-[0.09em] text-[var(--ink-muted)]">
            16-Feature Model Schema
          </span>
          <h2 className="mt-1 font-display text-[26px] sm:text-[30px] font-semibold tracking-[-0.025em] text-[var(--ink-primary)]">
            Configure Property Details
          </h2>
          <p className="mt-1.5 text-[14.5px] text-[var(--ink-secondary)]">
            Optional numeric fields left blank are handled by the trained pipeline imputer (never forced to zero).
          </p>
        </div>
        {metadataError && onRetryMetadata && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--semantic-warn)]/40 bg-[#FDF4EA] px-3 py-1.5 text-[11.5px] text-[#743F0E]">
            <span>Metadata unavailable (using verified defaults).</span>
            <button
              type="button"
              disabled={metadataRetrying}
              onClick={onRetryMetadata}
              className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)] border border-[var(--border-subtle)] disabled:opacity-60 cursor-pointer"
            >
              {metadataRetrying ? "Retrying…" : "Retry"}
            </button>
          </div>
        )}
      </div>

      {/* PRIMARY 4 INPUTS */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-2">
          <label htmlFor="est-city" className="text-[13.5px] font-medium text-[var(--ink-primary)]">
            City <span className="text-[var(--semantic-err)]">*</span>
          </label>
          <select
            id="est-city"
            value={values.city}
            onChange={(e) => onChange("city", e.target.value as SupportedCity)}
            className="h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-pill)] px-3.5 text-[15px] text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none cursor-pointer"
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="est-area" className="text-[13.5px] font-medium text-[var(--ink-primary)]">
            Area (sq.ft.) <span className="text-[var(--semantic-err)]">*</span>
          </label>
          <input
            id="est-area"
            type="number"
            min={1}
            max={100000}
            step="any"
            value={values.area_sqft}
            onChange={(e) => onChange("area_sqft", e.target.value)}
            placeholder="e.g. 950"
            aria-invalid={Boolean(errors.area_sqft)}
            aria-describedby={errors.area_sqft ? "est-area-error" : undefined}
            className={`h-12 rounded-xl border bg-[var(--surface-pill)] px-3.5 text-[15px] text-[var(--ink-primary)] tabular-nums focus:outline-none ${
              errors.area_sqft
                ? "border-[var(--semantic-err)]"
                : "border-[var(--border-subtle)] focus:border-[var(--ink-primary)]"
            }`}
          />
          {errors.area_sqft && (
            <span id="est-area-error" role="alert" className="text-[12px] text-[var(--semantic-err)]">{errors.area_sqft}</span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="est-area-type" className="text-[13.5px] font-medium text-[var(--ink-primary)]">
            Area Type <span className="text-[var(--semantic-err)]">*</span>
          </label>
          <select
            id="est-area-type"
            value={values.area_type}
            onChange={(e) => onChange("area_type", e.target.value as AreaType)}
            className="h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-pill)] px-3.5 text-[15px] text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none cursor-pointer"
          >
            <option value="carpet">Carpet Area</option>
            <option value="super">Super Built-up Area</option>
          </select>
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="est-bhk" className="text-[13.5px] font-medium text-[var(--ink-primary)]">
            BHK Configuration
          </label>
          <input
            id="est-bhk"
            type="number"
            min={0.5}
            max={20}
            step={0.5}
            value={values.bhk}
            onChange={(e) => onChange("bhk", e.target.value)}
            placeholder="0.5 = Studio, 2, 3…"
            aria-invalid={Boolean(errors.bhk)}
            aria-describedby={errors.bhk ? "est-bhk-error" : undefined}
            className={`h-12 rounded-xl border bg-[var(--surface-pill)] px-3.5 text-[15px] text-[var(--ink-primary)] tabular-nums focus:outline-none ${
              errors.bhk
                ? "border-[var(--semantic-err)]"
                : "border-[var(--border-subtle)] focus:border-[var(--ink-primary)]"
            }`}
          />
          {errors.bhk && <span id="est-bhk-error" role="alert" className="text-[12px] text-[var(--semantic-err)]">{errors.bhk}</span>}
        </div>
      </div>

      {/* EXPANDABLE 12 ADDITIONAL INPUTS */}
      <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls="more-property-details"
          className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--ink-primary)] hover:text-[var(--ink-secondary)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-peach)] rounded-lg"
        >
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          <span>More property details (+12 specs)</span>
        </button>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              id="more-property-details"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <OptionalNumeric
                  id="est-bath"
                  label="Bathrooms"
                  value={values.bathroom_num}
                  onChange={(v) => onChange("bathroom_num", v)}
                  error={errors.bathroom_num}
                  placeholder="Optional"
                  min={0}
                  max={20}
                />
                <OptionalNumeric
                  id="est-balcony"
                  label="Balconies"
                  value={values.balcony_num}
                  onChange={(v) => onChange("balcony_num", v)}
                  error={errors.balcony_num}
                  placeholder="Optional"
                  min={0}
                  max={20}
                />
                <OptionalNumeric
                  id="est-floor"
                  label="Floor Number"
                  value={values.floor_num}
                  onChange={(v) => onChange("floor_num", v)}
                  error={errors.floor_num}
                  placeholder="0 = Ground"
                  min={-5}
                  max={150}
                />
                <OptionalNumeric
                  id="est-total-floors"
                  label="Total Floors"
                  value={values.total_floors}
                  onChange={(v) => onChange("total_floors", v)}
                  error={errors.total_floors}
                  placeholder="Optional"
                  min={1}
                  max={150}
                />
                <OptionalNumeric
                  id="est-parking"
                  label="Covered Parking"
                  value={values.parking_covered}
                  onChange={(v) => onChange("parking_covered", v)}
                  error={errors.parking_covered}
                  placeholder="0–10"
                  min={0}
                  max={10}
                />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <SelectField
                  id="est-furnishing"
                  label="Furnishing Status"
                  value={values.furnishing}
                  options={cats.furnishing}
                  onChange={(v) => onChange("furnishing", v)}
                />
                <SelectField
                  id="est-transaction"
                  label="Transaction Type"
                  value={values.transaction}
                  options={cats.transaction}
                  onChange={(v) => onChange("transaction", v)}
                />
                <SelectField
                  id="est-facing"
                  label="Facing Direction"
                  value={values.facing}
                  options={cats.facing}
                  onChange={(v) => onChange("facing", v)}
                />
                <SelectField
                  id="est-ownership"
                  label="Ownership Type"
                  value={values.ownership}
                  options={cats.ownership}
                  onChange={(v) => onChange("ownership", v)}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="text-[12px] font-medium text-[var(--ink-secondary)]">Overlooking:</span>
                {[
                  { key: "overlooking_park" as const, label: "Garden / Park" },
                  { key: "overlooking_pool" as const, label: "Swimming Pool" },
                  { key: "overlooking_main_road" as const, label: "Main Road" },
                ].map(({ key, label }) => {
                  const checked = values[key];
                  return (
                    <label
                      key={key}
                      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer focus-within:ring-2 focus-within:ring-[var(--accent-peach)] focus-within:ring-offset-1 ${
                        checked
                          ? "border-[var(--surface-charcoal)] bg-[var(--surface-charcoal)] text-white"
                          : "border-[var(--border-subtle)] bg-[var(--surface-pill)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => onChange(key, e.target.checked)}
                        className="sr-only"
                      />
                      <span>{label}</span>
                    </label>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* INTERVAL SELECTOR + SUBMIT */}
      <div className="mt-6 flex flex-col gap-4 border-t border-[var(--border-subtle)] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[12px] font-medium text-[var(--ink-secondary)]">
            Nominal conformal interval:
          </span>
          <div
            role="radiogroup"
            aria-label="Nominal conformal interval coverage level"
            className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--surface-pill)] p-1"
          >
            {INTERVAL_LEVELS.map((lvl) => {
              const active = intervalLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChangeIntervalLevel(lvl)}
                  className={`rounded-full px-3.5 py-1 text-[12.5px] font-semibold transition-colors cursor-pointer tabular-nums ${
                    active
                      ? "bg-[var(--accent-peach)] text-[var(--ink-on-accent)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {lvl}%
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || apiOffline}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[var(--accent-peach)] px-7 text-[14px] font-semibold text-[var(--ink-on-accent)] transition-colors hover:bg-[var(--accent-amber)] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Estimating…</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Estimate Price</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}

function OptionalNumeric({
  id,
  label,
  value,
  onChange,
  error,
  placeholder,
  min,
  max,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  placeholder: string;
  min: number;
  max: number;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[13.5px] font-medium text-[var(--ink-primary)]">
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`h-11 rounded-xl border bg-[var(--surface-pill)] px-3.5 text-[14.5px] text-[var(--ink-primary)] tabular-nums focus:outline-none ${
          error
            ? "border-[var(--semantic-err)]"
            : "border-[var(--border-subtle)] focus:border-[var(--ink-primary)]"
        }`}
      />
      {error && <span id={`${id}-error`} role="alert" className="text-[12px] text-[var(--semantic-err)]">{error}</span>}
    </div>
  );
}

function SelectField({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-[13.5px] font-medium text-[var(--ink-primary)]">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-pill)] px-3.5 text-[14.5px] text-[var(--ink-primary)] focus:border-[var(--ink-primary)] focus:outline-none cursor-pointer"
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}
