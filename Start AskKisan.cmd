@echo off
rem Double-click to start the site. An older copy of this site is closed first; other programs are left alone.
title AskKisan
cd /d "%~dp0backend"
if not exist ".venv\Scripts\python.exe" echo The site is not installed yet. Follow step 1 in README.md. & pause & exit /b 1
set "HERE=%CD%\.venv\"
powershell -NoProfile -Command "$on = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if (-not $on) { exit 0 }; $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $on.OwningProcess); $up = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $p.ParentProcessId); $ours = @($p, $up) | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($env:HERE, 'OrdinalIgnoreCase') }; if (-not $ours) { Write-Host ('Another program is using port 8000: ' + $p.Name + '. Close it, then try again.'); exit 1 }; Write-Host 'Closing the older copy of the site.'; @($p) + @($ours) | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep 1"
if errorlevel 1 pause & exit /b 1
echo Open http://localhost:8000 in your browser. Keep this window open while you use the site.
.venv\Scripts\python -m uvicorn app.main:app --port 8000
pause
