@echo off
chcp 65001 >nul
title SalesDog - Canliya Guncelle (GitHub -> Render)
cd /d "%~dp0"

echo.
echo ==========================================
echo   SalesDog Canli Guncelleme
echo   GitHub'a gonderilir, Render otomatik yenilenir.
echo ==========================================
echo.

git status --short
echo.

for /f %%i in ('git status --porcelain') do set HAS_CHANGES=1
if not defined HAS_CHANGES (
    echo Gonderilecek yeni degisiklik yok.
    echo.
    pause
    exit /b 0
)

set /p MSG="Guncelleme notu (bos birakirsaniz otomatik yazilir): "
if "%MSG%"=="" set MSG=SalesDog guncelleme (%DATE% %TIME:~0,5%)

echo.
echo [1/3] Dosyalar hazirlaniyor...
git add .
if errorlevel 1 goto :hata

echo [2/3] Kayit olusturuluyor...
git commit -m "%MSG%"
if errorlevel 1 goto :hata

echo [3/3] GitHub'a gonderiliyor...
git push
if errorlevel 1 goto :hata

echo.
echo ==========================================
echo   Tamamlandi! Render 1-2 dakika icinde
echo   yeni surumu otomatik olarak yayinlar.
echo ==========================================
echo.
pause
exit /b 0

:hata
echo.
echo [HATA] Islem sirasinda bir sorun olustu. Yukaridaki mesaji kontrol edin.
echo.
pause
exit /b 1
