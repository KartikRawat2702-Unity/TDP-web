@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================================
echo   AgriExport Scraper - Auto Setup and Run
echo ============================================================

:: ── Step 0: Locate Python ────────────────────────────────────
set "PYTHON_EXE="

:: Check common install locations
for %%P in (
    "%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python310\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python39\python.exe"
    "C:\Python313\python.exe"
    "C:\Python312\python.exe"
    "C:\Python311\python.exe"
    "C:\Python310\python.exe"
) do (
    if exist %%P (
        set "PYTHON_EXE=%%~P"
        goto :found_python
    )
)

:: Check PATH for a working python that isn't the WindowsApps stub
for /f "delims=" %%i in ('where python 2^>nul') do (
    if not "%%i"=="%LOCALAPPDATA%\Microsoft\WindowsApps\python.exe" (
        "%%i" --version >nul 2>&1
        if !errorlevel! == 0 (
            set "PYTHON_EXE=%%i"
            goto :found_python
        )
    )
)

echo.
echo [ERROR] Python 3.10+ is required but was not found on this system.
echo.
echo  Please install Python from:
echo    https://www.python.org/downloads/
echo.
echo  IMPORTANT: During installation, check "Add python.exe to PATH"
echo  Then re-run this script.
echo.
pause
exit /b 1

:found_python
echo.
echo [OK] Python found: %PYTHON_EXE%
"%PYTHON_EXE%" --version

:: ── Step 1: Install pip dependencies ─────────────────────────
echo.
echo [1/3] Installing Python dependencies...
"%PYTHON_EXE%" -m pip install -r requirements.txt --quiet
if errorlevel 1 (
    echo [ERROR] pip install failed. Check your internet connection.
    pause
    exit /b 1
)
echo     Done.

:: ── Step 2: Install Playwright Chromium ──────────────────────
echo.
echo [2/3] Installing Playwright Chromium browser...
"%PYTHON_EXE%" -m playwright install chromium
if errorlevel 1 (
    echo [ERROR] Playwright browser install failed.
    pause
    exit /b 1
)
echo     Done.

:: ── Step 3: Run the scraper ───────────────────────────────────
echo.
echo [3/3] Running scraper and writing GitHub Pages JSON...
echo.
"%PYTHON_EXE%" scraper.py --output "..\TDP-main\data"

echo.
echo ============================================================
echo  Done! Check the TDP-main\data\ folder for output.
echo ============================================================
pause
