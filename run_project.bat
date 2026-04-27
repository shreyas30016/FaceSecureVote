@echo off
cd /d "%~dp0"
echo Starting FaceSecure Vote Server...
echo -----------------------------------

:: Load .env if present
if exist ".env" (
    for /f "usebackq tokens=1,* delims==" %%A in (".env") do (
        set "%%A=%%B"
    )
)

:: Check if Python is installed
set PYTHON_CMD=py
python --version >nul 2>&1
if %errorlevel% equ 0 set PYTHON_CMD=python

:: Install requirements
echo [INFO] Installing requirements...
%PYTHON_CMD% -m pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo [WARNING] Required pip modules may not be installed. Continuing anyway...
)

:: Set Env vars (fallbacks if .env missing)
set FLASK_ENV=development
if not defined SECRET_KEY set SECRET_KEY=dev_secret_key_facesecure

:: Run the Flask App
echo [INFO] Starting backend server...
%PYTHON_CMD% backend/app.py

pause
