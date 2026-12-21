/** Consistent human-readable labels for the exact 16 EstateIQ v1 input features. */

export const FEATURE_LABELS: Record<string, string> = {
  area_sqft: "Property Area (sq.ft.)",
  city: "City",
  bathroom_num: "Bathroom Count",
  area_type: "Area Type (Carpet / Super)",
  total_floors: "Total Floors",
  bhk: "BHK Configuration",
  floor_num: "Floor Number",
  balcony_num: "Balcony Count",
  parking_covered: "Covered Parking",
  furnishing: "Furnishing Status",
  transaction: "Transaction Type",
  facing: "Facing Direction",
  ownership: "Ownership Type",
  overlooking_park: "Overlooking Park",
  overlooking_pool: "Overlooking Pool",
  overlooking_main_road: "Overlooking Main Road",
};

export function getFeatureLabel(key: string): string {
  return FEATURE_LABELS[key] ?? key;
}

export const FALLBACK_CATEGORIES = {
  furnishing: ["Semi-Furnished", "Unfurnished", "Furnished", "Unknown"],
  transaction: ["Resale", "New Property", "Other", "Unknown"],
  facing: [
    "East",
    "North",
    "North-East",
    "North-West",
    "West",
    "South",
    "South-East",
    "South-West",
    "Unknown",
  ],
  ownership: ["Freehold", "Co-operative Society", "Leasehold", "Power Of Attorney", "Unknown"],
};
