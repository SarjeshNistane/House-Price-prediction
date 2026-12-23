import { lazy, Suspense, useEffect, useRef, useState } from "react";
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
import { MethodologyGrid } from "./components/sections/MethodologyGrid";
import { Footer } from "./components/layout/Footer";

const MarketExplorer = lazy(() =>
  import("./components/sections/MarketExplorer").then((m) => ({ default: m.MarketExplorer }))
);
const PerformanceTabs = lazy(() =>
  import("./components/sections/PerformanceTabs").then((m) => ({ default: m.PerformanceTabs }))
);
const ArchitectureGallery = lazy(() =>
  import("./components/sections/ArchitectureGallery").then((m) => ({ default: m.ArchitectureGallery }))
);
const BatchPredictionModal = lazy(() =>
  import("./components/modals/BatchPredictionModal").then((m) => ({ default: m.BatchPredictionModal }))
);
import { API_CONFIG, estateApi } from "./lib/api";
import { assetUrl } from "./lib/assets";
import { validatePropertyFields } from "./lib/validation";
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
  const healthInFlightRef = useRef<Promise<HealthResponse> | null>(null);
  const lastSubmittedRef = useRef<PropertyInput | null>(null);

  // Scroll-spy: keep the active pill in the sticky TopNav synchronized with visible section
  useEffect(() => {
    const ids = ["estimate", "explain", "markets", "performance", "methodology"];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: "-90px 0px -45% 0px", threshold: [0.15, 0.35, 0.6] }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const checkHealthOnce = (signal?: AbortSignal): Promise<HealthResponse> => {
    if (healthInFlightRef.current) return healthInFlightRef.current;
    const p = estateApi.health({ signal }).finally(() => {
      healthInFlightRef.current = null;
    });
    healthInFlightRef.current = p;
    return p;
  };

  useEffect(() => {
    if (!API_CONFIG.isConfigured) {
      setApiOffline(true);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;

    async function loadSecondaryData() {
      const [mRes, metaRes, perfRes] = await Promise.allSettled([
        estateApi.marketSummary({ signal: controller.signal }),
        estateApi.metadata({ signal: controller.signal }),
        estateApi.performance({ signal: controller.signal }),
      ]);
      if (cancelled) return;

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

    async function loadInitial() {
      // Wait for /health first (non-blocking — UI already rendered) so cold-start
      // spin-up never causes analytics endpoints to fail prematurely.
      try {
        const h = await checkHealthOnce(controller.signal);
        if (cancelled) return;
        setHealth(h);
        setApiOffline(!h.full_prediction_service_ready);
        await loadSecondaryData();
      } catch {
        if (cancelled) return;
        setHealth(null);
        setApiOffline(true);
        const msg = "Backend is currently waking up or unreachable. Click Retry once ready.";
        setMarketError(msg);
        setMetadataError(msg);
        setPerfError(msg);
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

  const handleRetryHealth = async () => {
    if (!API_CONFIG.isConfigured || healthRetrying) return;
    setHealthRetrying(true);
    try {
      const h = await checkHealthOnce();
      setHealth(h);
      setApiOffline(!h.full_prediction_service_ready);
      if (h.full_prediction_service_ready && (!metadata || !market || !performance)) {
        const [mRes, metaRes, perfRes] = await Promise.allSettled([
          !market ? estateApi.marketSummary() : Promise.resolve(market),
          !metadata ? estateApi.metadata() : Promise.resolve(metadata),
          !performance ? estateApi.performance() : Promise.resolve(performance),
        ]);
        if (mRes.status === "fulfilled") { setMarket(mRes.value); setMarketError(null); }
        if (metaRes.status === "fulfilled") { setMetadata(metaRes.value); setMetadataError(null); }
        if (perfRes.status === "fulfilled") { setPerformance(perfRes.value); setPerfError(null); }
      }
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
    const res = validatePropertyFields(v);
    if (!res.ok || !res.property) {
      return { ok: false, errors: res.fieldErrors as EstimatorFormErrors };
    }
    return { ok: true, errors: {}, payload: res.property };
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
    <div className="relative min-h-screen w-full">
      {/* Continuous full-page architectural background behind all frosted glass sections */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#14110d]"
      >
        <img
          src={assetUrl("images/hero-residence.jpg")}
          alt=""
          className="h-full w-full object-cover object-center scale-[1.03]"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(16,13,10,0.40) 0%, rgba(16,13,10,0.48) 50%, rgba(16,13,10,0.62) 100%)",
          }}
        />
      </div>

      {/* Full-width edge-to-edge responsive shell across desktop, laptop, tablet & mobile */}
      <div className="relative z-10 w-full">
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
          <div id="estimator" className="scroll-mt-[84px] warm-ambient-bg space-y-6 px-5 py-10 sm:px-8 lg:px-10 lg:py-14">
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

            <div className="mx-auto w-full max-w-[1440px]">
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
          </div>

          {/* STAGE 08.2.5: PLANETVISION Split KPI Strip */}
          <SplitMetricStrip performance={performance} apiOffline={apiOffline} />

          {/* STAGE 08.2.5: AMBER HOUSE Dark OVERVIEW Band */}
          <DarkOverviewBand metadata={metadata} performance={performance} />

          {/* STAGE 08.2.5: Supported-City Historical Market Explorer */}
          <Suspense
            fallback={<div className="mx-auto my-8 h-[320px] max-w-[1440px] animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-cream)]" />}
          >
            <MarketExplorer
              market={market}
              apiOffline={apiOffline}
              isRetrying={marketRetrying}
              errorMessage={marketError}
              onRetry={API_CONFIG.isConfigured ? handleRetryMarket : undefined}
            />
          </Suspense>

          {/* STAGE 08.2.6: Model Performance Dashboard */}
          <Suspense
            fallback={<div className="mx-auto my-8 h-[380px] max-w-[1440px] animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-cream)]" />}
          >
            <PerformanceTabs
              performance={performance}
              apiOffline={apiOffline}
              isRetrying={perfRetrying}
              errorMessage={perfError}
              onRetry={API_CONFIG.isConfigured ? handleRetryPerformance : undefined}
            />
          </Suspense>

          {/* STAGE 08.2.7: Methodology Specification Grid */}
          <MethodologyGrid metadata={metadata} />

          {/* STAGE 08.2.7: Decorative Architectural Gallery */}
          <Suspense
            fallback={<div className="mx-auto my-8 h-[320px] max-w-[1440px] animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-cream)]" />}
          >
            <ArchitectureGallery />
          </Suspense>
        </main>

        {/* STAGE 08.2.7: Espresso-Charcoal Editorial Footer */}
        <Footer modelVersion={health?.model_version} />
      </div>

      {/* STAGE 08.2.8: Functional Batch CSV Estimator Modal */}
      {batchOpen && (
        <Suspense fallback={null}>
          <BatchPredictionModal
            open={batchOpen}
            onClose={() => setBatchOpen(false)}
            apiOffline={apiOffline}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
