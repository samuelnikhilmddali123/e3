@echo off
title ETHREE Sale Launcher (sale.ethree.in)
setlocal

set "ROOT_DIR=%~dp0"
set "BACKEND_DIR=%ROOT_DIR%backend"
set "FRONTEND_DIR=%ROOT_DIR%frontend"
set "TUNNEL_CFG=C:\Users\USER\.cloudflared\sale-tunnel.yml"
set "TUNNEL_ID=275e8f34-b34c-46f2-b648-289021ad2a54"

if not exist "%FRONTEND_DIR%\dist\index.html" (
  echo Building frontend production bundle...
  pushd "%FRONTEND_DIR%"
  call npm run build
  popd
)

if exist "C:\Users\USER\IAS-\backend\cloudflared.exe" (
  set "CF_EXE=C:\Users\USER\IAS-\backend\cloudflared.exe"
) else if exist "C:\Program Files (x86)\cloudflared\cloudflared.exe" (
  set "CF_EXE=C:\Program Files (x86)\cloudflared\cloudflared.exe"
) else (
  set "CF_EXE=cloudflared"
)

echo Starting ETHREE Backend Server on port 8091...
start "ETHREE Backend (8091)" /D "%BACKEND_DIR%" cmd /k "node server.js"

echo Starting Cloudflare Tunnel for https://sale.ethree.in...
start "Cloudflare Tunnel - sale.ethree.in" "%CF_EXE%" tunnel --config "%TUNNEL_CFG%" run %TUNNEL_ID%

echo.
echo Launched backend and Cloudflare tunnel.
echo Live URL: https://sale.ethree.in
timeout /t 3 >nul
