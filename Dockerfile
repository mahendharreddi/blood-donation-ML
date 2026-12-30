FROM node:24-bookworm-slim AS ui
WORKDIR /site
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
RUN npm run build

FROM python:3.12-slim-bookworm
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY requirements.lock .
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.16.0 && pip install --no-cache-dir -r requirements.lock
COPY backend ./backend
COPY database/migrations ./database/migrations
COPY models/importance.csv models/lightgbm.txt models/scaler.json models/TabNet_Model.zip ./models/
COPY --from=ui /site/dist ./frontend/dist
USER 10001
CMD ["python", "-m", "backend.cloud"]
