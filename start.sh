#!/usr/bin/env bash
# start.sh — Запуск Career Path на macOS / Linux (тільки Web + API, без OmniRoute)
set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

echo "========================================================"
echo "          Запуск Career Path (macOS / Linux)"
echo "========================================================"
echo ""

# Перевірка наявності .env для API
if [ ! -f "$DIR/apps/api/.env" ] && [ -f "$DIR/apps/api/.env.example" ]; then
  cp "$DIR/apps/api/.env.example" "$DIR/apps/api/.env"
fi

# Перевірка наявності venv для API
if [ ! -d "$DIR/apps/api/.venv" ] && ! command -v uv &> /dev/null; then
  echo "Створення Python virtual environment для API..."
  python3 -m venv "$DIR/apps/api/.venv"
  "$DIR/apps/api/.venv/bin/pip" install --upgrade pip
  "$DIR/apps/api/.venv/bin/pip" install -e "$DIR/apps/api"
fi

# 1. Запуск Backend API (порт 8000)
echo "[1/2] Запуск Backend API на порту 8000..."
if [ -f "$DIR/apps/api/.venv/bin/uvicorn" ]; then
  (cd "$DIR/apps/api" && "$DIR/apps/api/.venv/bin/uvicorn" app.main:app --host 127.0.0.1 --port 8000 --reload) &
  API_PID=$!
elif command -v uv &> /dev/null; then
  (cd "$DIR/apps/api" && uv run uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload) &
  API_PID=$!
else
  (cd "$DIR/apps/api" && python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload) &
  API_PID=$!
fi

# 2. Запуск Frontend Web (порт 3000)
echo "[2/2] Запуск Frontend Web на порту 3000..."
(cd "$DIR/apps/web" && npm run dev -- -p 3000) &
WEB_PID=$!

cleanup() {
  echo ""
  echo "Зупинка всіх процесів..."
  kill $API_PID $WEB_PID 2>/dev/null || true
  exit 0
}
trap cleanup SIGINT SIGTERM EXIT

echo ""
echo "Очікування 3 секунди для ініціалізації..."
sleep 3

echo ""
echo "========================================================"
echo "   Сервіси успішно активовані!"
echo "   - Web: http://localhost:3000"
echo "   - API Docs: http://127.0.0.1:8000/docs"
echo "========================================================"
echo ""
echo "Відкриваю браузер..."
open http://localhost:3000 2>/dev/null || xdg-open http://localhost:3000 2>/dev/null || true

# Очікуємо сигнал завершення (Ctrl+C)
wait
