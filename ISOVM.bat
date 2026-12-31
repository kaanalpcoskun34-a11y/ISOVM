@echo off
chcp 65001 >nul
set "URL=https://github.com/kaanalpcoskun34-a11y/isovm/releases/download/v1.0/ISOVM.exe"
echo ISOVM.exe indiriliyor, biraz bekle...
where curl >nul 2>&1 && curl -L -o "%~dp0ISOVM.exe" "%URL%"
if not exist "%~dp0ISOVM.exe" powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls11 -bor [Net.SecurityProtocolType]::Tls; (New-Object Net.WebClient).DownloadFile('%URL%', '%~dp0ISOVM.exe')"
if exist "%~dp0ISOVM.exe" (echo Bitti. ISOVM.exe bu klasorde.) else (echo Indirilemedi. Internet baglantisini kontrol et ya da hata mesajini yaz.)
pause
