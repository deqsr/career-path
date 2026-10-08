@echo off
chcp 65001 > nul
title Career Path — Запуск через Docker Compose

echo ========================================================
echo       🐳 Запуск екосистеми Career Path у Docker
echo ========================================================
echo.

set "ROOT=%~dp0"
cd /d "%ROOT%"

rem Перевірка наявності .env для API
if not exist "%ROOT%apps\api\.env" (
    if exist "%ROOT%apps\api\.env.example" (
        copy "%ROOT%apps\api\.env.example" "%ROOT%apps\api\.env" >nul
    )
)

rem Автооновлення через Git
where git >nul 2>&1
if %errorlevel% equ 0 if exist .git (
    echo [Git] Перевірка наявності оновлень у репозиторії...
    git fetch origin --quiet 2>nul
    if %errorlevel% equ 0 (
        call :check_git_updates
    ) else (
        echo [Git] Віддалений репозиторій недоступний. Продовжуємо...
    )
    echo.
)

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
goto :eof

:check_git_updates
set "LOCAL_REV="
set "REMOTE_REV="
for /f "tokens=*" %%a in ('git rev-parse HEAD 2^>nul') do set "LOCAL_REV=%%a"
for /f "tokens=*" %%b in ('git rev-parse origin/main 2^>nul') do set "REMOTE_REV=%%b"

if not defined LOCAL_REV goto :eof
if not defined REMOTE_REV goto :eof

if "%LOCAL_REV%"=="%REMOTE_REV%" (
    echo [Git] Репозиторій актуальний, нових змін немає.
    goto :eof
)

git merge-base --is-ancestor HEAD origin/main >nul 2>&1
if %errorlevel% equ 0 (
    echo [Git] Знайдено нові оновлення в origin/main. Завантаження...
    git diff --quiet apps/api/career.db >nul 2>&1
    if errorlevel 1 (
        echo [Git] Створення резервної копії локальної БД та оновлення...
        copy /y "%ROOT%apps\api\career.db" "%ROOT%apps\api\career.local_backup.db" >nul 2>&1
        git checkout -- apps/api/career.db >nul 2>&1
    )
    git pull origin main
    if %errorlevel% equ 0 (
        echo [Git] Оновлення успішно встановлені!
    ) else (
        echo [Git Warning] Не вдалося автоматично оновити. Продовжуємо з поточною версією...
    )
) else (
    echo [Git] Локальна гілка відрізняється від origin/main. Автооновлення пропущено.
)
goto :eof
