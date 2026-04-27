@echo off
cd /d "%~dp0"
echo ===================================
echo   Starting FaceSecure Vote System
echo ===================================
echo.

:: Check if Python is installed
set PYTHON_CMD=py
python --version >nul 2>&1
if %errorlevel% equ 0 set PYTHON_CMD=python

:: Install standard requirements quietly
echo [INFO] Checking dependencies (this may take a moment)...
%PYTHON_CMD% -m pip install -r requirements.txt >nul 2>&1

:: Start the Flask backend server in a new dedicated window
echo [INFO] Launching Backend Server...
start "FaceSecure Vote Backend" cmd /k "title FaceSecure Vote API Server & echo Starting API Server... & %PYTHON_CMD% backend\app.py"

:: Give the server a couple of seconds to initialize before the frontend fetches data
echo [INFO] Waiting for backend to initialize...
timeout /t 3 /nobreak > nul

:: Open the frontend in the default web browser
echo [INFO] Opening Frontend in Web Browser...
start "" "%~dp0frontend\pages\index.html"

echo [INFO] Startup complete! You can close this window.
exit
