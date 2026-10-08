#!/usr/bin/env bash
# start.sh — Запуск Career Path на macOS / Linux (тільки Web + API, без OmniRoute)
set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
cd "$DIR"

echo "========================================================"
echo "          Запуск Career Path (macOS / Linux)"
echo "========================================================"
echo ""

# Перевірка наявності оновлень у Git
if command -v git &> /dev/null && [ -d "$DIR/.git" ]; then
  echo "[Git] Перевірка наявності оновлень у репозиторії..."
  if git fetch origin --quiet 2>/dev/null; then
    LOCAL_REV=$(git rev-parse HEAD 2>/dev/null || true)
    REMOTE_REV=$(git rev-parse origin/main 2>/dev/null || true)
    if [ -n "$LOCAL_REV" ] && [ -n "$REMOTE_REV" ] && [ "$LOCAL_REV" != "$REMOTE_REV" ]; then
      if git merge-base --is-ancestor HEAD origin/main 2>/dev/null; then
        echo "[Git] Знайдено нові оновлення в origin/main. Завантаження..."
        if ! git diff --quiet apps/api/career.db 2>/dev/null; then
          echo "[Git] Створення локальної копії БД перед оновленням..."
          cp "$DIR/apps/api/career.db" "$DIR/apps/api/career.local_backup.db" 2>/dev/null || true
          git checkout -- apps/api/career.db 2>/dev/null || true
        fi
        git pull origin main || echo "[Git Warning] Не вдалося автоматично оновити."
      fi
    else
      echo "[Git] Репозиторій актуальний."
    fi
  fi
  echo ""
fi

# Перевірка наявності .env для API
if [ ! -f "$DIR/apps/api/.env" ] && [ -f "$DIR/apps/api/.env.example" ]; then
  cp "$DIR/apps/api/.env.example" "$DIR/apps/api/.env"
fi

# Перевірка наявності venv для API
if [ ! -d "$DIR/apps/api/.venv" ] && ! command -v uv &> /dev/null; then
  echo "Створення Python virtual environment для API..."
  PYTHON_BIN="python3"
  if command -v python3.12 &> /dev/null; then
    PYTHON_BIN="python3.12"
  fi
  "$PYTHON_BIN" -m venv "$DIR/apps/api/.venv"
  "$DIR/apps/api/.venv/bin/pip" install --upgrade pip
  "$DIR/apps/api/.venv/bin/pip" install -e "$DIR/apps/api"
fi

# Перевірка наявності node_modules для Web
if [ ! -d "$DIR/apps/web/node_modules" ]; then
  echo "Встановлення npm залежностей для Web..."
  (cd "$DIR/apps/web" && npm install)
fi

# 1. Запуск Sandbox Runner (порт 8001)
echo "[1/3] Запуск Code Sandbox на порту 8001..."
if [ -f "$DIR/apps/api/.venv/bin/uvicorn" ]; then
  (cd "$DIR/apps/sandbox" && "$DIR/apps/api/.venv/bin/uvicorn" app.main:app --host 127.0.0.1 --port 8001) &
  SANDBOX_PID=$!
fi

# 2. Запуск Backend API (порт 8000)
echo "[2/3] Запуск Backend API на порту 8000..."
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

# 3. Запуск Frontend Web (порт 3000)
echo "[3/3] Запуск Frontend Web на порту 3000..."
(cd "$DIR/apps/web" && npm run dev -- -p 3000) &
WEB_PID=$!

cleanup() {
  echo ""
  echo "Зупинка всіх процесів..."
  kill $API_PID $WEB_PID $SANDBOX_PID 2>/dev/null || true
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
echo "   - Sandbox: http://localhost:8001"
echo "========================================================"
echo ""
echo "Відкриваю браузер..."
open http://localhost:3000 2>/dev/null || xdg-open http://localhost:3000 2>/dev/null || true

# Очікуємо сигнал завершення (Ctrl+C)
wait
