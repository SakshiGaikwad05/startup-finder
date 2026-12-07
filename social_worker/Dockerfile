FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 TWS_TELEMETRY=0 WORKER_DATA_DIR=/app/data
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN useradd -m worker && mkdir -p /app/data && chown -R worker /app/data
USER worker
VOLUME ["/app/data"]
CMD ["python", "run.py"]
