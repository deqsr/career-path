@echo off
chcp 65001 > nul
title Career Path

echo ========================================================
echo       Starting Career Path Ecosystem
echo ========================================================
echo.

set "ROOT=%~dp0"
set "PARENT=%~dp0..\"
cd /d "%ROOT%"

rem Ensure .env exists for API
if not exist "%ROOT%apps\api\.env" (
    if exist "%ROOT%apps\api\.env.example" (
        copy "%ROOT%apps\api\.env.example" "%ROOT%apps\api\.env" >nul
    )
)

rem Git auto-update check
where git >nul 2>&1
if %errorlevel% equ 0 if exist .git (
    echo [Git] Checking for updates from remote repository...
    git fetch origin --quiet 2>nul
    if %errorlevel% equ 0 (
        call :check_git_updates
    ) else (
        echo [Git] Remote is unreachable. Continuing with local version...
    )
    echo.
)

rem 1. Backend API (FastAPI) on port 8000
echo [1/3] Starting Backend API on port 8000...
if exist "%ROOT%apps\api\.venv\Scripts\python.exe" (
    start "Career-Path-API" /d "%ROOT%apps\api" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-include *.yaml --reload-include *.yml"
) else (
    start "Career-Path-API" /d "%ROOT%apps\api" cmd /k "uv run python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --reload-include *.yaml --reload-include *.yml"
)

rem 2. Frontend Web (Next.js) on port 3000
echo [2/3] Starting Frontend Web on port 3000...
start "Career-Path-Web" /d "%ROOT%apps\web" cmd /k "npm run dev -- -p 3000"

rem 3. AI Gateway (OmniRoute) on port 20128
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
goto :eof

:check_git_updates
set "LOCAL_REV="
set "REMOTE_REV="
for /f "tokens=*" %%a in ('git rev-parse HEAD 2^>nul') do set "LOCAL_REV=%%a"
for /f "tokens=*" %%b in ('git rev-parse origin/main 2^>nul') do set "REMOTE_REV=%%b"

if not defined LOCAL_REV goto :eof
if not defined REMOTE_REV goto :eof

if "%LOCAL_REV%"=="%REMOTE_REV%" (
    echo [Git] Repository is already up to date.
    goto :eof
)

git merge-base --is-ancestor HEAD origin/main >nul 2>&1
if %errorlevel% equ 0 (
    echo [Git] New updates found on origin/main. Pulling latest changes...
    git diff --quiet apps/api/career.db >nul 2>&1
    if errorlevel 1 (
        echo [Git] Backing up local career.db and updating to remote version...
        copy /y "%ROOT%apps\api\career.db" "%ROOT%apps\api\career.local_backup.db" >nul 2>&1
        git checkout -- apps/api/career.db >nul 2>&1
    )
    git pull origin main
    if %errorlevel% equ 0 (
        echo [Git] Successfully updated to latest version!
    ) else (
        echo [Git Warning] Could not pull automatically. Continuing with current version...
    )
) else (
    echo [Git] Local branch is ahead or diverged. Skipping auto-pull.
)
goto :eof
