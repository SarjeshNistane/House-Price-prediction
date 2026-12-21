import { useId } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, ArrowRight, Building2, Layers, Maximize2 } from "lucide-react";
import type { AreaType, MarketCitySummary, SupportedCity } from "../../types/api";
import { formatINR, formatNumber, formatSqft } from "../../lib/format";
import { assetUrl } from "../../lib/assets";

interface HeroSectionProps {
  cities: SupportedCity[];
  selectedCity: SupportedCity;
  onSelectCity: (city: SupportedCity) => void;
  areaSqft: string;
  onChangeArea: (val: string) => void;
  areaType: AreaType;
  onChangeAreaType: (val: AreaType) => void;
  bhk: string;
  onChangeBhk: (val: string) => void;
  citySummaries: MarketCitySummary[];
  apiOffline: boolean;
  onEstimateClick: () => void;
}

export function HeroSection({
  cities,
  selectedCity,
  onSelectCity,
  areaSqft,
  onChangeArea,
  areaType,
  onChangeAreaType,
  bhk,
  onChangeBhk,
  citySummaries,
  apiOffline,
  onEstimateClick,
}: HeroSectionProps) {
  const activeSummary = citySummaries.find((c) => c.city === selectedCity);
  const mumbaiSummary = citySummaries.find((c) => c.city === "Mumbai");
  const isMumbai = selectedCity === "Mumbai";
  const isNagpur = selectedCity === "Nagpur";

  return (
    <section id="estimate" className="scroll-mt-[84px] px-2 pb-4 sm:px-4 lg:px-6 lg:pb-5">
      {/* Immersive architectural hero frame */}
      <div className="relative overflow-hidden rounded-[var(--radius-hero)] bg-[#1d1c1a] min-h-[340px] sm:min-h-[460px] lg:min-h-[620px] xl:min-h-[680px]">
        <img
          src={assetUrl("images/hero-residence.jpg")}
          alt="Contemporary dusk Indian residential architecture (decorative design imagery)"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Restrained directional scrim for readable overlays */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(18,17,15,0.42) 0%, rgba(18,17,15,0.12) 45%, rgba(18,17,15,0.58) 100%)",
          }}
        />

        {/* Top-center translucent city selector pills (Mansionify motif) */}
        <div className="relative z-10 flex flex-col items-center pt-5 sm:pt-7 px-3 sm:px-4">
          <div
            role="tablist"
            aria-label="Target Indian city"
            className="flex items-center justify-center gap-0.5 sm:gap-1.5 rounded-full border border-white/25 bg-black/25 p-1 backdrop-blur-md max-w-full overflow-x-auto"
          >
            {cities.map((city) => {
              const active = city === selectedCity;
              return (
                <button
                  key={city}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onSelectCity(city)}
                  className={`whitespace-nowrap shrink-0 rounded-full px-2 sm:px-3.5 py-1.5 text-[11px] sm:text-[12.5px] font-medium transition-all cursor-pointer ${
                    active
                      ? "bg-white text-[var(--ink-primary)] shadow-sm"
                      : "text-white/90 hover:bg-white/15"
                  }`}
                >
                  {city}
                </button>
              );
            })}
          </div>

          {/* Subtle headline for mobile & atmospheric framing */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="mt-8 sm:mt-10 text-center max-w-2xl"
          >
            <h1 className="font-display text-[clamp(2rem,4.6vw,3.6rem)] font-semibold leading-[1.03] tracking-[-0.03em] text-white drop-shadow-sm">
              Intelligent Property
              <br className="hidden sm:inline" /> Price Estimation
            </h1>
            <p className="mt-2.5 text-[13px] sm:text-[14px] text-white/85">
              Conformal prediction intervals &amp; SHAP explainability across four Indian cities.
            </p>
          </motion.div>
        </div>

        {/* Subtle desktop callout pin using real backend median (positioned in clear sky) */}
        {mumbaiSummary && (
          <div className="hidden xl:flex items-start gap-2.5 absolute right-[6%] top-[32%] z-10 pointer-events-none rounded-full border border-white/25 bg-black/30 px-3.5 py-2 backdrop-blur-md">
            <div className="mt-1.5 h-2.5 w-2.5 rounded-full border border-white/80 bg-white/30 flex items-center justify-center shrink-0">
              <div className="h-1 w-1 rounded-full bg-white" />
            </div>
            <div className="text-left leading-tight text-white">
              <div className="font-condensed text-[20px] font-semibold tracking-tight tabular-nums">
                {formatINR(mumbaiSummary.median_amount_inr)}
              </div>
              <div className="text-[10.5px] uppercase tracking-[0.06em] text-white/80">
                Mumbai Median · Historical
              </div>
            </div>
          </div>
        )}

        {/* Decorative image honesty caption */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 hidden lg:block z-10">
          <span className="rounded-full bg-black/35 px-3 py-1 text-[10.5px] tracking-[0.02em] text-white/80 backdrop-blur-sm">
            Decorative architectural imagery — not an actual dataset listing
          </span>
        </div>

        {/* DESKTOP FLOATING BOTTOM-LEFT ESTIMATOR CARD */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: "easeOut" }}
          className="hidden lg:block absolute bottom-5 left-5 z-20 w-[410px] rounded-[var(--radius-card)] bg-white p-6 shadow-[var(--shadow-float)]"
        >
          <EstimatorEntryCardContent
            selectedCity={selectedCity}
            areaSqft={areaSqft}
            onChangeArea={onChangeArea}
            areaType={areaType}
            onChangeAreaType={onChangeAreaType}
            bhk={bhk}
            onChangeBhk={onChangeBhk}
            onEstimateClick={onEstimateClick}
          />
        </motion.div>

        {/* DESKTOP FLOATING BOTTOM-RIGHT HISTORICAL SNAPSHOT CARD */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.14, ease: "easeOut" }}
          className="hidden lg:block absolute bottom-5 right-5 z-20 w-[290px] rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-float)]"
        >
          <HistoricalSnapshotCardContent
            city={selectedCity}
            summary={activeSummary}
            apiOffline={apiOffline}
            isMumbai={isMumbai}
            isNagpur={isNagpur}
          />
        </motion.div>
      </div>

      {/* MOBILE / TABLET: Cards sit cleanly BELOW the hero image (never overcrowded!) */}
      <div className="mt-4 grid gap-4 md:grid-cols-[1.35fr_1fr] lg:hidden">
        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-white p-5">
          <EstimatorEntryCardContent
            selectedCity={selectedCity}
            areaSqft={areaSqft}
            onChangeArea={onChangeArea}
            areaType={areaType}
            onChangeAreaType={onChangeAreaType}
            bhk={bhk}
            onChangeBhk={onChangeBhk}
            onEstimateClick={onEstimateClick}
          />
        </div>
        <div className="rounded-[var(--radius-card)] border border-[var(--border-subtle)] bg-white p-5">
          <HistoricalSnapshotCardContent
            city={selectedCity}
            summary={activeSummary}
            apiOffline={apiOffline}
            isMumbai={isMumbai}
            isNagpur={isNagpur}
          />
        </div>
      </div>

      <p className="mt-2 text-center text-[11px] text-[var(--ink-muted)] lg:hidden">
        Decorative architectural imagery — not an actual dataset listing.
      </p>
    </section>
  );
}

interface EstimatorContentProps {
  selectedCity: SupportedCity;
  areaSqft: string;
  onChangeArea: (val: string) => void;
  areaType: AreaType;
  onChangeAreaType: (val: AreaType) => void;
  bhk: string;
  onChangeBhk: (val: string) => void;
  onEstimateClick: () => void;
}

function EstimatorEntryCardContent({
  selectedCity,
  areaSqft,
  onChangeArea,
  areaType,
  onChangeAreaType,
  bhk,
  onChangeBhk,
  onEstimateClick,
}: EstimatorContentProps) {
  const uid = useId();
  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-[var(--ink-primary)]">
            Estimate Asking Price
          </h2>
          <p className="mt-1 text-[12.5px] text-[var(--ink-secondary)]">
            {selectedCity} · Flat / apartment historical asking-price estimator
          </p>
        </div>
      </div>

      {/* Compact inline inputs matching Reference 1 chips */}
      <div className="mt-4 grid grid-cols-1 min-[420px]:grid-cols-3 gap-2">
        <label
          htmlFor={`${uid}-area`}
          className="flex flex-col gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-pill)] px-2.5 py-2"
        >
          <span className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
            Area (sqft)
          </span>
          <input
            id={`${uid}-area`}
            name="quick_area_sqft"
            type="number"
            min={100}
            max={50000}
            step={10}
            value={areaSqft}
            onChange={(e) => onChangeArea(e.target.value)}
            className="w-full bg-transparent text-[13.5px] font-semibold text-[var(--ink-primary)] tabular-nums focus:outline-none"
            aria-label="Area in square feet"
          />
        </label>

        <label
          htmlFor={`${uid}-area-type`}
          className="flex flex-col gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-pill)] px-2.5 py-2"
        >
          <span className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            <Layers className="h-3 w-3" aria-hidden="true" />
            Area Type
          </span>
          <select
            id={`${uid}-area-type`}
            name="quick_area_type"
            value={areaType}
            onChange={(e) => onChangeAreaType(e.target.value as AreaType)}
            className="w-full bg-transparent text-[13.5px] font-semibold text-[var(--ink-primary)] focus:outline-none cursor-pointer"
            aria-label="Area type"
          >
            <option value="carpet">Carpet</option>
            <option value="super">Super</option>
          </select>
        </label>

        <label
          htmlFor={`${uid}-bhk`}
          className="flex flex-col gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-pill)] px-2.5 py-2"
        >
          <span className="flex items-center gap-1 text-[10.5px] font-medium uppercase tracking-[0.04em] text-[var(--ink-muted)]">
            <Building2 className="h-3 w-3" aria-hidden="true" />
            BHK
          </span>
          <select
            id={`${uid}-bhk`}
            name="quick_bhk"
            value={bhk}
            onChange={(e) => onChangeBhk(e.target.value)}
            className="w-full bg-transparent text-[13.5px] font-semibold text-[var(--ink-primary)] focus:outline-none cursor-pointer"
            aria-label="BHK configuration"
          >
            <option value="0.5">Studio</option>
            <option value="1">1 BHK</option>
            <option value="2">2 BHK</option>
            <option value="3">3 BHK</option>
            <option value="4">4 BHK</option>
            <option value="5">5 BHK</option>
          </select>
        </label>
      </div>

      <button
        type="button"
        onClick={onEstimateClick}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--accent-peach)] px-5 py-2.5 text-[13.5px] font-semibold text-[var(--ink-on-accent)] transition-colors hover:bg-[var(--accent-amber)] cursor-pointer"
      >
        <span>Continue to Full Estimator</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

interface SnapshotProps {
  city: SupportedCity;
  summary?: MarketCitySummary;
  apiOffline: boolean;
  isMumbai: boolean;
  isNagpur: boolean;
}

function HistoricalSnapshotCardContent({ city, summary, apiOffline, isMumbai, isNagpur }: SnapshotProps) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          Historical Sample
        </span>
        <span className="rounded-full bg-[var(--surface-cream)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
          {city}
        </span>
      </div>

      {summary ? (
        <>
          <div className="mt-2 font-condensed text-[36px] font-semibold leading-none text-[var(--ink-primary)] tabular-nums">
            {formatINR(summary.median_amount_inr)}
          </div>
          <p className="mt-1.5 text-[12.5px] text-[var(--ink-secondary)]">
            Median asking price · <span className="tabular-nums">n = {formatNumber(summary.n_records)}</span> listings
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-subtle)] pt-3 text-[12.5px]">
            <div>
              <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">Med. Area</div>
              <div className="font-semibold text-[var(--ink-primary)] tabular-nums">
                {formatSqft(summary.median_area_sqft)}
              </div>
            </div>
            <div>
              <div className="text-[11px] uppercase tracking-[0.04em] text-[var(--ink-muted)]">EDA ₹/sqft</div>
              <div className="font-semibold text-[var(--ink-primary)] tabular-nums">
                ₹{formatNumber(summary.median_eda_price_per_sqft)}
              </div>
            </div>
          </div>

          {(isMumbai || isNagpur) && (
            <div className="mt-3 flex items-start gap-1.5 rounded-xl bg-[#FDF4EA] px-2.5 py-2 text-[11.5px] leading-snug text-[#7C4711]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--semantic-warn)]" aria-hidden="true" />
              <span>
                {isMumbai
                  ? "Pooled 90% interval undercovered in Mumbai (77.6% observed)."
                  : "Low-sample city (n=63 test, R²=0.176). Interpret cautiously."}
              </span>
            </div>
          )}
        </>
      ) : apiOffline ? (
        <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-cream)] p-3 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]">
          API is temporarily unreachable. Click <strong>Retry</strong> in the header to reconnect and load historical statistics.
        </div>
      ) : (
        <div className="mt-3 h-24 animate-pulse rounded-xl bg-[var(--surface-cream)]" />
      )}
    </div>
  );
}
