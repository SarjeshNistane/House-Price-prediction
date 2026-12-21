import { useEffect, useRef, useState } from "react";
import { FreshnessBanner } from "./components/layout/FreshnessBanner";
import { TopNav } from "./components/layout/TopNav";
import { HeroSection } from "./components/hero/HeroSection";
import {
  FullEstimatorForm,
  type EstimatorFormErrors,
  type EstimatorFormValues,
} from "./components/estimator/FullEstimatorForm";
import { ResultsSection } from "./components/results/ResultsSection";
import { SplitMetricStrip } from "./components/sections/SplitMetricStrip";
import { DarkOverviewBand } from "./components/sections/DarkOverviewBand";
import { MarketExplorer } from "./components/sections/MarketExplorer";
import { PerformanceTabs } from "./components/sections/PerformanceTabs";
import { MethodologyGrid } from "./components/sections/MethodologyGrid";
import { ArchitectureGallery } from "./components/sections/ArchitectureGallery";
import { Footer } from "./components/layout/Footer";
import { BatchPredictionModal } from "./components/modals/BatchPredictionModal";
import { API_CONFIG, estateApi } from "./lib/api";
import type {
  ExplanationResponse,
  HealthResponse,
  IntervalLevel,
  MarketSummaryResponse,
  MetadataResponse,
  PerformanceResponse,
  PredictionResponse,
  PropertyInput,
  SupportedCity,
} from "./types/api";

const DEFAULT_CITIES: SupportedCity[] = ["Bangalore", "Pune", "Mumbai", "Nagpur"];

const INITIAL_FORM: EstimatorFormValues = {
  city: "Pune",
  area_sqft: "950",
  area_type: "carpet",
  bhk: "2",
  bathroom_num: "2",
  balcony_num: "1",
  floor_num: "4",
  total_floors: "12",
  parking_covered: "1",
  furnishing: "Semi-Furnished",
  transaction: "Resale",
  facing: "East",
  ownership: "Freehold",
  overlooking_park: true,
  overlooking_pool: false,
  overlooking_main_road: false,
};

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : NaN;
}

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [metadata, setMetadata] = useState<MetadataResponse | null>(null);
  const [market, setMarket] = useState<MarketSummaryResponse | null>(null);
  const [performance, setPerformance] = useState<PerformanceResponse | null>(null);
  const [apiOffline, setApiOffline] = useState(!API_CONFIG.isConfigured);
  const apiConfigError = API_CONFIG.errorMessage;
  const [healthRetrying, setHealthRetrying] = useState(false);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [metadataRetrying, setMetadataRetrying] = useState(false);
  const [marketError, setMarketError] = useState<string | null>(null);
  const [marketRetrying, setMarketRetrying] = useState(false);
  const [perfError, setPerfError] = useState<string | null>(null);
  const [perfRetrying, setPerfRetrying] = useState(false);

  const [activeSection, setActiveSection] = useState("estimate");
  const [formValues, setFormValues] = useState<EstimatorFormValues>(INITIAL_FORM);
  const [formErrors, setFormErrors] = useState<EstimatorFormErrors>({});
  const [intervalLevel, setIntervalLevel] = useState<IntervalLevel>(90);

  const [isPredicting, setIsPredicting] = useState(false);
  const [isExplaining, setIsExplaining] = useState(false);
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [explanation, setExplanation] = useState<ExplanationResponse | null>(null);
  const [explanationError, setExplanationError] = useState<string | null>(null);
  const [stageNotice, setStageNotice] = useState<string | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);

  const requestCounterRef = useRef(0);
  const activeAbortRef = useRef<AbortController | null>(null);
  const lastSubmittedRef = useRef<PropertyInput | null>(null);

  useEffect(() => {
    if (!API_CONFIG.isConfigured) {
      setApiOffline(true);
      return;
    }
    let cancelled = false;
    async function loadInitial() {
      // Load each service independently so a single endpoint failure never locks the app
      const [hRes, mRes, metaRes, perfRes] = await Promise.allSettled([
        estateApi.health(),
        estateApi.marketSummary(),
        estateApi.metadata(),
        estateApi.performance(),
      ]);
      if (cancelled) return;

      if (hRes.status === "fulfilled") {
        setHealth(hRes.value);
        // Distinguish unreachable server from reachable server with unready model
        setApiOffline(!hRes.value.full_prediction_service_ready);
      } else {
        setHealth(null);
        setApiOffline(true);
      }

      if (mRes.status === "fulfilled") {
        setMarket(mRes.value);
        setMarketError(null);
      } else {
        setMarketError(
          mRes.reason instanceof Error ? mRes.reason.message : "Market summary temporarily unavailable."
        );
      }
      if (metaRes.status === "fulfilled") {
        setMetadata(metaRes.value);
        setMetadataError(null);
      } else {
        setMetadataError(
          metaRes.reason instanceof Error ? metaRes.reason.message : "Metadata temporarily unavailable."
        );
      }
      if (perfRes.status === "fulfilled") {
        setPerformance(perfRes.value);
        setPerfError(null);
      } else {
        setPerfError(
          perfRes.reason instanceof Error ? perfRes.reason.message : "Performance metrics temporarily unavailable."
        );
      }
    }
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRetryHealth = async () => {
    if (!API_CONFIG.isConfigured || healthRetrying) return;
    setHealthRetrying(true);
    try {
      const h = await estateApi.health();
      setHealth(h);
      setApiOffline(!h.full_prediction_service_ready);
    } catch {
      setHealth(null);
      setApiOffline(true);
    } finally {
      setHealthRetrying(false);
    }
  };

  const handleRetryMetadata = async () => {
    if (!API_CONFIG.isConfigured || metadataRetrying) return;
    setMetadataRetrying(true);
    try {
      const meta = await estateApi.metadata();
      setMetadata(meta);
      setMetadataError(null);
    } catch (err) {
      setMetadataError(err instanceof Error ? err.message : "Metadata temporarily unavailable.");
    } finally {
      setMetadataRetrying(false);
    }
  };

  const handleRetryMarket = async () => {
    if (!API_CONFIG.isConfigured || marketRetrying) return;
    setMarketRetrying(true);
    try {
      const m = await estateApi.marketSummary();
      setMarket(m);
      setMarketError(null);
    } catch (err) {
      setMarketError(err instanceof Error ? err.message : "Market summary temporarily unavailable.");
    } finally {
      setMarketRetrying(false);
    }
  };

  const handleRetryPerformance = async () => {
    if (!API_CONFIG.isConfigured || perfRetrying) return;
    setPerfRetrying(true);
    try {
      const p = await estateApi.performance();
      setPerformance(p);
      setPerfError(null);
    } catch (err) {
      setPerfError(err instanceof Error ? err.message : "Performance metrics temporarily unavailable.");
    } finally {
      setPerfRetrying(false);
    }
  };

  const updateField = <K extends keyof EstimatorFormValues>(key: K, val: EstimatorFormValues[K]) => {
    setFormValues((prev) => ({ ...prev, [key]: val }));
  };

  const validateForm = (v: EstimatorFormValues): { ok: boolean; errors: EstimatorFormErrors; payload?: PropertyInput } => {
    const errs: EstimatorFormErrors = {};
    const area = Number(v.area_sqft);
    if (!v.area_sqft.trim() || !Number.isFinite(area) || area <= 0 || area > 100000) {
      errs.area_sqft = "Enter a valid area between 1 and 100,000 sq.ft.";
    }

    const bhk = parseOptionalNumber(v.bhk);
    if (bhk !== null && (Number.isNaN(bhk) || bhk <= 0 || bhk > 20)) {
      errs.bhk = "BHK must be between 0.5 and 20.";
    }

    const bath = parseOptionalNumber(v.bathroom_num);
    if (bath !== null && (Number.isNaN(bath) || bath < 0 || bath > 20)) {
      errs.bathroom_num = "Must be 0–20.";
    }

    const balc = parseOptionalNumber(v.balcony_num);
    if (balc !== null && (Number.isNaN(balc) || balc < 0 || balc > 20)) {
      errs.balcony_num = "Must be 0–20.";
    }

    const fl = parseOptionalNumber(v.floor_num);
    if (fl !== null && (Number.isNaN(fl) || fl < -5 || fl > 150)) {
      errs.floor_num = "Must be -5 to 150.";
    }

    const totFl = parseOptionalNumber(v.total_floors);
    if (totFl !== null && (Number.isNaN(totFl) || totFl < 1 || totFl > 150)) {
      errs.total_floors = "Must be 1 to 150.";
    }

    if (fl !== null && totFl !== null && !Number.isNaN(fl) && !Number.isNaN(totFl) && fl > totFl) {
      errs.floor_num = "Floor cannot exceed total floors.";
    }

    const park = parseOptionalNumber(v.parking_covered);
    if (park !== null && (Number.isNaN(park) || park < 0 || park > 10)) {
      errs.parking_covered = "Must be 0–10.";
    }

    if (Object.keys(errs).length > 0) {
      return { ok: false, errors: errs };
    }

    return {
      ok: true,
      errors: {},
      payload: {
        city: v.city,
        area_type: v.area_type,
        area_sqft: area,
        bhk,
        bathroom_num: bath,
        balcony_num: balc,
        floor_num: fl,
        total_floors: totFl,
        parking_covered: park,
        furnishing: v.furnishing,
        transaction: v.transaction,
        facing: v.facing,
        ownership: v.ownership,
        overlooking_park: v.overlooking_park,
        overlooking_pool: v.overlooking_pool,
        overlooking_main_road: v.overlooking_main_road,
      },
    };
  };

  const handleSubmit = async () => {
    const check = validateForm(formValues);
    setFormErrors(check.errors);
    if (!check.ok || !check.payload) return;

    // Cancel any previous in-flight prediction/explanation request cleanly
    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    lastSubmittedRef.current = check.payload;

    const reqId = ++requestCounterRef.current;
    setIsPredicting(true);
    setIsExplaining(true);
    setPrediction(null);
    setPredictionError(null);
    setExplanation(null);
    setExplanationError(null);

    document.getElementById("estimator")?.scrollIntoView({ behavior: "smooth", block: "start" });

    const [predRes, expRes] = await Promise.allSettled([
      estateApi.predict(check.payload, intervalLevel, { signal: controller.signal }),
      estateApi.explain(check.payload, { signal: controller.signal }),
    ]);

    // Ignore cancelled or stale responses
    if (reqId !== requestCounterRef.current || controller.signal.aborted) return;

    if (predRes.status === "fulfilled") {
      setPrediction(predRes.value);
      setPredictionError(null);
    } else {
      setPrediction(null);
      setPredictionError(
        predRes.reason instanceof Error ? predRes.reason.message : "Unable to generate prediction."
      );
      setExplanation(null);
      setExplanationError(null);
      setIsPredicting(false);
      setIsExplaining(false);
      return;
    }

    if (expRes.status === "fulfilled") {
      setExplanation(expRes.value);
      setExplanationError(null);
    } else {
      setExplanation(null);
      setExplanationError(
        expRes.reason instanceof Error ? expRes.reason.message : "Explanation temporarily unavailable."
      );
    }

    setIsPredicting(false);
    setIsExplaining(false);
  };

  /** Retry ONLY the SHAP explanation without clearing a valid prediction or resetting the form. */
  const handleRetryExplain = async () => {
    const payload = lastSubmittedRef.current;
    if (!payload || isExplaining) return;
    const reqId = requestCounterRef.current;
    setIsExplaining(true);
    setExplanationError(null);
    try {
      const exp = await estateApi.explain(payload);
      if (reqId !== requestCounterRef.current) return;
      setExplanation(exp);
    } catch (err) {
      if (reqId !== requestCounterRef.current) return;
      setExplanationError(err instanceof Error ? err.message : "Explanation temporarily unavailable.");
    } finally {
      if (reqId === requestCounterRef.current) setIsExplaining(false);
    }
  };

  const handleSelectSection = (id: string) => {
    setActiveSection(id);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setStageNotice(null);
  };

  return (
    <div className="min-h-screen w-full bg-[var(--surface-white)]">
      {/* Full-width edge-to-edge responsive shell across desktop, laptop, tablet & mobile */}
      <div className="w-full bg-[var(--surface-white)]">
        <FreshnessBanner modelVersion={health?.model_version} />

        <TopNav
          health={health}
          apiOffline={apiOffline}
          healthRetrying={healthRetrying}
          onRetryHealth={API_CONFIG.isConfigured ? handleRetryHealth : undefined}
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
          onOpenBatch={() => setBatchOpen(true)}
        />

        <main>
          <HeroSection
            cities={DEFAULT_CITIES}
            selectedCity={formValues.city}
            onSelectCity={(c) => updateField("city", c)}
            areaSqft={formValues.area_sqft}
            onChangeArea={(v) => updateField("area_sqft", v)}
            areaType={formValues.area_type}
            onChangeAreaType={(v) => updateField("area_type", v)}
            bhk={formValues.bhk}
            onChangeBhk={(v) => updateField("bhk", v)}
            citySummaries={market?.cities ?? []}
            apiOffline={apiOffline}
            onEstimateClick={() =>
              document.getElementById("estimator")?.scrollIntoView({ behavior: "smooth" })
            }
          />

          {apiConfigError && (
            <div
              role="alert"
              className="mx-3 mt-2 mb-3 rounded-xl border border-[var(--semantic-warn)]/45 bg-[#FDF4EA] px-4 py-3 text-[13px] text-[#743F0E] sm:mx-6"
            >
              {apiConfigError}
            </div>
          )}

          {stageNotice && (
            <div
              role="status"
              aria-live="polite"
              className="mx-4 mb-4 flex items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-cream)] px-4 py-3 text-[13px] text-[var(--ink-secondary)]"
            >
              <span>{stageNotice}</span>
              <button
                type="button"
                onClick={() => setStageNotice(null)}
                className="shrink-0 text-[12px] font-semibold text-[var(--ink-primary)] underline underline-offset-2 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* WARM LINEN BAND — Full 16-Feature Estimator + Live Conformal & SHAP Results */}
          <div id="estimator" className="space-y-6 bg-[var(--surface-cream)] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
            <FullEstimatorForm
              values={formValues}
              onChange={updateField}
              intervalLevel={intervalLevel}
              onChangeIntervalLevel={setIntervalLevel}
              metadata={metadata}
              metadataError={metadataError}
              metadataRetrying={metadataRetrying}
              onRetryMetadata={API_CONFIG.isConfigured ? handleRetryMetadata : undefined}
              errors={formErrors}
              isSubmitting={isPredicting}
              apiOffline={apiOffline}
              onSubmit={handleSubmit}
            />

            <ResultsSection
              prediction={prediction}
              predictionError={predictionError}
              explanation={explanation}
              explanationError={explanationError}
              isPredicting={isPredicting}
              isExplaining={isExplaining}
              activeIntervalLevel={intervalLevel}
              onSelectIntervalLevel={setIntervalLevel}
              onRetryExplain={handleRetryExplain}
            />
          </div>

          {/* STAGE 08.2.5: PLANETVISION Split KPI Strip */}
          <SplitMetricStrip performance={performance} apiOffline={apiOffline} />

          {/* STAGE 08.2.5: AMBER HOUSE Dark OVERVIEW Band */}
          <DarkOverviewBand metadata={metadata} performance={performance} />

          {/* STAGE 08.2.5: Supported-City Historical Market Explorer */}
          <MarketExplorer
            market={market}
            apiOffline={apiOffline}
            isRetrying={marketRetrying}
            errorMessage={marketError}
            onRetry={API_CONFIG.isConfigured ? handleRetryMarket : undefined}
          />

          {/* STAGE 08.2.6: Model Performance Dashboard */}
          <PerformanceTabs
            performance={performance}
            apiOffline={apiOffline}
            isRetrying={perfRetrying}
            errorMessage={perfError}
            onRetry={API_CONFIG.isConfigured ? handleRetryPerformance : undefined}
          />

          {/* STAGE 08.2.7: Methodology Specification Grid */}
          <MethodologyGrid metadata={metadata} />

          {/* STAGE 08.2.7: Decorative Architectural Gallery */}
          <ArchitectureGallery />
        </main>

        {/* STAGE 08.2.7: Espresso-Charcoal Editorial Footer */}
        <Footer modelVersion={health?.model_version} />
      </div>

      {/* STAGE 08.2.8: Functional Batch CSV Estimator Modal */}
      <BatchPredictionModal
        open={batchOpen}
        onClose={() => setBatchOpen(false)}
        apiOffline={apiOffline}
      />
    </div>
  );
}

export default App;
