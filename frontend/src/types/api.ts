/** Exact TypeScript mirrors of EstateIQ FastAPI v1.0.0-conformal schemas. */

export type SupportedCity = "Bangalore" | "Pune" | "Mumbai" | "Nagpur";
export type AreaType = "carpet" | "super";
export type IntervalLevel = 80 | 90 | 95;

export interface PropertyInput {
  city: SupportedCity;
  area_type: AreaType;
  area_sqft: number;
  bhk?: number | null;
  bathroom_num?: number | null;
  balcony_num?: number | null;
  floor_num?: number | null;
  total_floors?: number | null;
  parking_covered?: number | null;
  overlooking_park: boolean;
  overlooking_pool: boolean;
  overlooking_main_road: boolean;
  furnishing: string;
  transaction: string;
  facing: string;
  ownership: string;
}

export interface HealthResponse {
  api_status: string;
  model_loaded: boolean;
  model_ready: boolean;
  conformal_ready: boolean;
  explanation_ready: boolean;
  full_prediction_service_ready: boolean;
  model_version: string | null;
  artifact_available: boolean;
}

export interface MetadataResponse {
  model_name: string;
  model_version: string;
  calibration_version: string;
  calibration_method: string;
  conformity_score: string;
  target: string;
  target_transformation: string;
  supported_cities: SupportedCity[];
  supported_interval_levels: IntervalLevel[];
  feature_schema: {
    numeric: string[];
    binary: string[];
    categorical: string[];
  };
  known_categories: Record<string, string[]>;
  fit_rows: number;
  cal_rows: number;
  cal_groups: number;
  cal_city_counts: Record<string, number>;
  dataset_type: string;
  intended_prediction_target: string;
  dataset_limitation_notice: string;
  limitations: string[];
}

export interface IntervalResult {
  nominal_coverage_pct: number;
  quantile_log: number;
  lower_inr: number;
  upper_inr: number;
  lower_display: string;
  upper_display: string;
  width_inr: number;
  is_city_conditional_guarantee: boolean;
}

export interface WarningSummary {
  has_warnings: boolean;
  invalid_input: string[];
  unsupported_category: string[];
  unseen_combination: string[];
  out_of_range_numeric: string[];
  high_uncertainty_warning: string[];
  city_uncertainty_notice: string;
}

export interface PredictionResponse {
  city: SupportedCity;
  estimated_price_inr: number;
  estimated_price_lakh: number;
  estimated_price_crore: number;
  estimated_price_display: string;
  predicted_log_price: number;
  estimate_interpretation: string;
  selected_interval_level: IntervalLevel;
  prediction_interval: IntervalResult;
  all_intervals: Record<string, IntervalResult>;
  model_name: string;
  model_version: string;
  calibration_version: string;
  calibration_method: string;
  warnings: WarningSummary;
  dataset_limitation_notice: string;
}

export interface BatchItemResult {
  index: number;
  valid: boolean;
  prediction: PredictionResponse | null;
  error: string | null;
}

export interface BatchPredictionResponse {
  total_records: number;
  valid_count: number;
  invalid_count: number;
  selected_interval_level: IntervalLevel;
  model_name: string;
  model_version: string;
  calibration_version: string;
  results: BatchItemResult[];
  dataset_limitation_notice: string;
}

export interface FeatureContribution {
  feature: string;
  value: string | number | boolean | null;
  shap_log_contribution: number;
  direction: "positive" | "negative" | "neutral";
}

export interface ExplanationResponse {
  city: SupportedCity;
  model_name: string;
  model_version: string;
  explanation_method: string;
  output_space: string;
  base_value_log: number;
  predicted_log_price: number;
  estimated_price_inr: number;
  sum_grouped_shap_log: number;
  additivity_error: number;
  contributions: FeatureContribution[];
  positive_contributions: FeatureContribution[];
  negative_contributions: FeatureContribution[];
  top_contributors: FeatureContribution[];
  interpretation_notice: string;
  dataset_limitation_notice: string;
}

export interface MarketCitySummary {
  city: SupportedCity;
  n_records: number;
  share_pct: number;
  mean_amount_inr: number;
  median_amount_inr: number;
  std_amount_inr: number;
  min_amount_inr: number;
  p25_amount_inr: number;
  p75_amount_inr: number;
  p95_amount_inr: number;
  max_amount_inr: number;
  median_area_sqft: number;
  median_eda_price_per_sqft: number;
  mean_eda_price_per_sqft: number;
  carpet_pct: number;
  super_pct: number;
  mode_bhk: number;
  pct_2bhk: number;
  pct_3bhk: number;
  extreme_gt_10cr_count: number;
}

export interface MarketSummaryResponse {
  label: string;
  cities: MarketCitySummary[];
  coverage_warnings: string[];
  dataset_limitation_notice: string;
}

export interface CityTestMetric {
  city: SupportedCity;
  n_obs: number;
  rmse_log: number;
  mae_log: number;
  r2_log: number;
  mae_inr: number;
  medae_inr: number;
  wape_pct: number;
  mape_pct: number;
  pct_within_20pct_rel_err: number;
  wape_ci95_low: number;
  wape_ci95_high: number;
  rmse_log_ci95_low: number;
  rmse_log_ci95_high: number;
}

export interface ConformalCityCoverage {
  nominal_coverage_pct: number;
  city: SupportedCity;
  n_test_obs: number;
  empirical_coverage_pct: number;
  coverage_ci95_low: number;
  coverage_ci95_high: number;
  median_width_inr: number;
  mean_rel_width_pct: number;
}

export interface PerformanceResponse {
  note: string;
  development_cv_comparison: Record<string, string | number | null>[];
  independent_test_overall: {
    n_obs?: number;
    rmse_log?: number;
    r2_log?: number;
    mae_inr?: number;
    medae_inr?: number;
    wape_pct?: number;
    pct_within_20pct_rel_err?: number;
    ci95?: Record<string, [number, number]>;
  };
  independent_test_by_city: CityTestMetric[];
  conformal_interval_overall: Record<string, string | number | null>[];
  conformal_interval_by_city: ConformalCityCoverage[];
  dataset_limitation_notice: string;
}
