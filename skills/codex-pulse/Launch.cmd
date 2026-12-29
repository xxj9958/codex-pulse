@echo off
setlocal
cd /d "%~dp0" || exit /b 1
where node >nul 2>nul || (echo Install Node.js 20+ first & pause & exit /b 1)
powershell.exe -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; $s=[System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea; $x=[Math]::Max($s.Left,$s.Right-415);$y=$s.Top+8;Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList @('server.cjs','--open',('--position='+$x+','+$y)) -WorkingDirectory (Get-Location).Path -WindowStyle Hidden"
if errorlevel 1 pause
