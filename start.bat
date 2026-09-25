@echo off
title Career Path

echo ========================================================
echo       Starting Career Path Ecosystem
echo ========================================================
echo.

set "ROOT=%~dp0"
set "PARENT=%~dp0..\"

:: 1. Backend API (FastAPI) on port 8000
echo [1/3] Starting Backend API on port 8000...
if exist "%ROOT%apps\api\.venv\Scripts\python.exe" (
    start "Career-Path-API" /d "%ROOT%apps\api" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-include *.yaml --reload-include *.yml"
) else (
    start "Career-Path-API" /d "%ROOT%apps\api" cmd /k "uv run python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-include *.yaml --reload-include *.yml"
)

:: 2. Frontend Web (Next.js) on port 3000
echo [2/3] Starting Frontend Web on port 3000...
start "Career-Path-Web" /d "%ROOT%apps\web" cmd /k "npm run dev -- -p 3000"

:: 3. AI Gateway (OmniRoute) on port 20128
echo [3/3] Starting OmniRoute AI Gateway on port 20128...
if exist "%PARENT%scripts\dev\start-runner.mjs" (
    start "Career-Path-OmniRoute" /d "%PARENT%" cmd /k "node --import tsx/esm scripts/dev/start-runner.mjs"
)

echo.
echo Waiting 4 seconds for services to initialize...
ping 127.0.0.1 -n 5 > nul

echo.
echo ========================================================
echo    Services successfully activated!
echo    - Web: http://localhost:3000
echo    - API Docs: http://127.0.0.1:8000/docs
echo    - AI Gateway: http://localhost:20128/v1
echo ========================================================
echo.
echo Opening browser...
start http://localhost:3000
