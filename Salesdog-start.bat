@echo off
chcp 65001 >nul
title SalesDog - Yerel Sunucu
cd /d "%~dp0"

set DATABASE_URL=local

echo.
echo ==========================================
echo   SalesDog Yerel Sunucu Baslatiliyor...
echo   Adres: http://localhost:3000
echo   Durdurmak icin: Ctrl+C
echo ==========================================
echo.

start "" cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:3000"
call npm run dev

pause
