@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul || (echo Installer Node.js 24 avant de continuer. & pause & exit /b 1)
if not exist "node_modules\tsx\package.json" (echo Executer npm ci dans ce dossier. & pause & exit /b 1)
if not exist "dist\game.js" (call npm run build || exit /b 1)
node.exe --import tsx "tools\lan.mjs"
if errorlevel 1 pause
