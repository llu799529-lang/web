@echo off
chcp 65001 >nul
title luoyabo-bigwork :409
cd /d "%~dp0backend"

netstat -ano | findstr ":409 " | findstr LISTENING >nul
if not errorlevel 1 goto ALREADY

where node >nul 2>nul
if errorlevel 1 goto NONODE

if not exist node_modules goto INSTALL
goto RUN

:INSTALL
echo Installing dependencies, please wait...
call npm install --no-audit --no-fund
if errorlevel 1 goto FAIL

:RUN
echo Checking database...
node seed\luo_init_db.js
echo.
echo Server: http://localhost:409
start "" http://localhost:409/index.html
node app.js
goto END

:ALREADY
echo Port 409 is already in use. Opening browser...
start "" http://localhost:409/index.html
timeout /t 3 >nul
exit /b

:NONODE
echo Node.js not found. Please install Node.js 18+ first.
pause
goto END

:FAIL
echo npm install failed. Check your network.
pause

:END
pause
