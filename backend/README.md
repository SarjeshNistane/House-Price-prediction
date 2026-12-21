# EstateIQ FastAPI Backend

Modular FastAPI serving backend for **EstateIQ – Indian House Price Prediction** (`v1.0.0-conformal`).

## Quick Start

```bash
pip install -r backend/requirements.txt
uvicorn backend.app.main:app --reload
```

Interactive Swagger docs: `http://127.0.0.1:8000/docs`

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `ESTATEIQ_CONFORMAL_MODEL_PATH` | `models/estateiq_v1_conformal_model.joblib` | Serving conformal model bundle |
| `ESTATEIQ_CONFORMAL_META_PATH` | `models/estateiq_v1_conformal_metadata.json` | Matching calibration & extrapolation metadata |
| `ESTATEIQ_REPORTS_DIR` | `reports` | Directory for aggregate performance/market reports |
| `ESTATEIQ_ALLOWED_ORIGINS` | `http://localhost:3000,...` | Comma-separated explicit CORS origins |
| `ESTATEIQ_MAX_BATCH_SIZE` | `200` | Maximum properties per `/predict/batch` call |

## Running Tests

```bash
python -m unittest discover -s tests -v
python -m unittest backend/tests/test_api.py -v
```
