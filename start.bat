@echo off
chcp 65001 > nul
title Career Path — Запуск платформи

echo ========================================================
echo       🚀 Запуск екосистеми Career Path (Python 3.14)
echo ========================================================
echo.

set "ROOT_DIR=%~dp0"

echo [1/3] Запуск Backend API (FastAPI) на порту 8000...
start "Career Path API" cmd /k "cd /d %ROOT_DIR%apps\api && uv run python -m uvicorn app.main:app --host 127.0.0.1 --port 8000"

echo [2/3] Запуск Frontend Web (Next.js) на порту 3000...
start "Career Path Web" cmd /k "cd /d %ROOT_DIR%apps\web && npm run start -- -p 3000"

echo [3/3] Очікування старту сервісів (4 секунди)...
timeout /t 4 /nobreak > nul

echo.
echo ========================================================
echo    🟢 Сервіси успішно активовано!
echo    - Веб-платформа: http://localhost:3000
echo    - API документація: http://localhost:8000/docs
echo    - ШІ Шлюз (OmniRoute): http://localhost:20128/v1
echo ========================================================
echo.
echo Відкриваємо браузер...
start http://localhost:3000

pause
