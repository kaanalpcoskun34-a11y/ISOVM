@echo off
chcp 65001 >nul
set "B=https://raw.githubusercontent.com/kaanalpcoskun34-a11y/isovm/main/PC-DOWS-Mini/"
set "OUT=%~dp0PC-DOWS-Mini.exe"
echo PC-DOWS Mini 4 parca halinde iniliyor, toplam 390 MB. Biraz bekle...
for %%P in (parca1 parca2 parca3 parca4) do call :indir %%P
copy /b "%~dp0parca1.bin"+"%~dp0parca2.bin"+"%~dp0parca3.bin"+"%~dp0parca4.bin" "%OUT%" >nul
if errorlevel 1 (echo Birlestirme basarisiz. & pause & exit /b 1)
del "%~dp0parca1.bin" "%~dp0parca2.bin" "%~dp0parca3.bin" "%~dp0parca4.bin"
echo Bitti. PC-DOWS-Mini.exe bu klasorde.
pause
exit /b 0

:indir
where curl >nul 2>&1 && curl -L -o "%~dp0%1.bin" "%B%%1.bin"
if not exist "%~dp0%1.bin" powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls11 -bor [Net.SecurityProtocolType]::Tls; (New-Object Net.WebClient).DownloadFile('%B%%1.bin','%~dp0%1.bin')"
exit /b 0
