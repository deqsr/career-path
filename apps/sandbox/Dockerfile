FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt && useradd --system --uid 10001 runner \
    && mkdir -p /run/sandbox && chown runner:runner /run/sandbox
COPY app ./app
USER runner
EXPOSE 8001
CMD ["uvicorn", "app.main:app", "--uds", "/run/sandbox/sandbox.sock"]
