@echo off
cd /d "%~dp0"
echo Syncing public -^> docs for GitHub Pages...
if exist docs rmdir /s /q docs
xcopy /e /i /y public docs >nul
echo Done. docs folder updated from public.
pause
