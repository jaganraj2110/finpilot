@echo off
cd /d "%~dp0"
echo.
echo ================================================
echo  Upload FinPilot to jaganraj2110/finpilot
echo ================================================
echo.
echo The site 404s because the GitHub repo is EMPTY.
echo You must push code while logged in as jaganraj2110.
echo.
echo STEP 1: Create a token (open browser)...
start https://github.com/settings/tokens/new?description=FinPilotPush&scopes=repo
echo.
echo   - Sign in as jaganraj2110
echo   - Check the "repo" scope
echo   - Generate token and COPY it
echo.
set /p TOKEN=STEP 2: Paste token here then press Enter: 
if "%TOKEN%"=="" (
  echo No token entered. Exiting.
  pause
  exit /b 1
)
echo.
echo Pushing code...
git remote set-url origin https://jaganraj2110:%TOKEN%@github.com/jaganraj2110/finpilot.git
git push -u origin main
set PUSH_OK=%ERRORLEVEL%
git remote set-url origin https://github.com/jaganraj2110/finpilot.git
echo.
if %PUSH_OK% EQU 0 (
  echo SUCCESS - code is on GitHub.
  echo.
  echo STEP 3: Enable Pages
  start https://github.com/jaganraj2110/finpilot/settings/pages
  echo   Source: Deploy from a branch
  echo   Branch: main
  echo   Folder: /public
  echo   Save, wait 2 minutes
  echo.
  echo Then open: https://jaganraj2110.github.io/finpilot/
) else (
  echo FAILED - token may be wrong or missing "repo" permission.
)
echo.
pause
