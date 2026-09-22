@echo off
title DraftMaster LoL - AI Coach Launcher
color 0b
clear

echo =====================================================================
echo    ______             __  __  ___               __            
echo   /_  __/__ ___  ___ / /_ /  |/  /___ _ ___  / /_ ___  ____ 
echo    / / / -_) _ `/ _ `/ __// /|_/ // _ `/(_- </ __// -_)/ __/ 
echo   /_/  \__/\_,_/\_,_/\__//_/  /_/ \_,_//___/ \__/ \__//_/    
echo                                                              
echo                AI-Powered League of Legends Draft Coach
echo =====================================================================
echo.

:: 1. Check Node.js
echo [1/4] Checking system prerequisites...
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo.
    echo ERROR: Node.js is not installed on this system!
    echo Node.js is required to host the local draft counselor server.
    echo Please download and install Node.js from: https://nodejs.org/
    echo.
    pause
    exit /b
)
echo Node.js is installed!
echo.

:: 2. Set Up Environment File
echo [2/4] Setting up environmental settings...
if not exist .env (
    if exist .env.example (
        echo Creating active .env file from .env.example...
        copy .env.example .env >nul
        echo Setup complete! IMPORTANT: Open the newly created '.env' file
        echo in a text editor and add your GEMINI_API_KEY.
    ) else (
        echo Creating empty .env file...
        echo GEMINI_API_KEY= > .env
    )
) else (
    echo Local .env configuration file detected.
)
echo.

:: 3. Install Dependencies
echo [3/4] Validating local installations (this may take a minute on first run)...
if not exist node_modules (
    echo Installing required packages...
    call npm install
) else (
    echo Local dependencies already present.
)
echo.

:: 4. Build and Run Application
echo [4/4] Activating production web servers...
echo Compiling optimized client bundles...
call npm run build

echo.
echo =====================================================================
echo SUCCESS! DraftMaster LoL is online and coaching.
echo Launching your browser to: http://localhost:3000
echo Keep this terminal window open to keep the AI coach running.
echo =====================================================================
echo.

:: Open default web browser to local app address
start http://localhost:3000

:: Start express production server
call npm run start

pause
