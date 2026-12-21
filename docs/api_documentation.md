# EstateIQ API Documentation

**Base URL (local):** `http://127.0.0.1:8000` | **Swagger UI:** `/docs`  
**Serving Model:** `HistGradientBoostingRegressor` (`v1.0.0-conformal`)  

> **Disclaimer:** Estimates represent historical scraped **asking prices** from a dataset without verified listing dates. They do not represent verified transaction prices or validated current 2026 market prices.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | API, model, conformal, and SHAP readiness flags |
| `GET` | `/metadata` | Model version, 16-feature schema, supported cities, limitations |
| `POST` | `/predict` | Single-property estimate + 80/90/95% conformal intervals + warnings |
| `POST` | `/predict/batch` | Multi-property batch prediction (max 200 items, partial-error safe) |
| `POST` | `/explain` | Grouped local SHAP explanation (`log1p` space, same conformal estimator) |
| `GET` | `/models/performance` | Verified CV, independent test, and conformal coverage metrics |
| `GET` | `/market/summary` | Historical scraped listing summary across the 4 target cities |

## Example `POST /predict` Request

```json
{
  "property": {
    "city": "Pune",
    "area_type": "carpet",
    "area_sqft": 950,
    "bhk": 2,
    "bathroom_num": 2,
    "balcony_num": 1,
    "floor_num": 4,
    "total_floors": 12,
    "parking_covered": 1,
    "overlooking_park": true,
    "overlooking_pool": false,
    "overlooking_main_road": false,
    "furnishing": "Semi-Furnished",
    "transaction": "Resale",
    "facing": "East",
    "ownership": "Freehold"
  },
  "interval_level": 90
}
```
