@echo off
echo Starting Claude Script Writer Dashboard...
echo Make sure you have filled in your GOOGLE_EMAIL and GOOGLE_APP_PASSWORD in the .env file!
echo.
start http://localhost:8472
npm run dashboard
pause
