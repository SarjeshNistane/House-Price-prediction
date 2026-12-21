# EstateIQ FastAPI Production Container (lean inference-only image)
# Copies ONLY serving code, conformal model artifact (1.58 MB), and aggregate reports.
FROM python:3.10-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000

WORKDIR /app

# Install pinned Python dependencies first for layer caching
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# Copy serving application & shared extrapolation utility
COPY backend ./backend
COPY src/extrapolation.py ./src/extrapolation.py

# Copy ONLY the Task 06 conformal serving bundle (NOT raw data or Task 05 artifact)
COPY models/estateiq_v1_conformal_model.joblib ./models/estateiq_v1_conformal_model.joblib
COPY models/estateiq_v1_conformal_metadata.json ./models/estateiq_v1_conformal_metadata.json

# Copy ONLY aggregate CSV/JSON reports served by /models/performance and /market/summary
COPY reports/validation/test_metrics.json ./reports/validation/test_metrics.json
COPY reports/validation/city_wise_test_metrics.csv ./reports/validation/city_wise_test_metrics.csv
COPY reports/validation/cv_comparison.csv ./reports/validation/cv_comparison.csv
COPY reports/uncertainty/prediction_interval_metrics.csv ./reports/uncertainty/prediction_interval_metrics.csv
COPY reports/uncertainty/city_wise_interval_coverage.csv ./reports/uncertainty/city_wise_interval_coverage.csv
COPY reports/eda/city_analysis.csv ./reports/eda/city_analysis.csv

EXPOSE 8000

CMD ["sh", "-c", "uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
