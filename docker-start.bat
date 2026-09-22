@echo off
chcp 65001 > nul
title Career Path — Запуск через Docker Compose

echo ========================================================
echo       🐳 Запуск екосистеми Career Path у Docker
echo ========================================================
echo.

where docker >nul 2>&1
if %errorlevel% neq 0 (
    echo [ПОМИЛКА] Docker не знайдено у системі або він не доданий у PATH.
    echo Будь ласка, встановіть Docker Desktop або використовуйте швидкий локальний запуск: start.bat
    echo.
    pause
    exit /b 1
)

echo [1/2] Запуск контейнерів через docker-compose...
docker compose up -d --build

echo [2/2] Перевірка статусу...
docker compose ps

echo.
echo ========================================================
echo    🟢 Контейнери розгорнуто!
echo    - Веб-платформа: http://localhost:3000
echo    - API документація: http://localhost:8000/docs
echo ========================================================
echo.
echo Відкриваємо браузер...
start http://localhost:3000

pause
