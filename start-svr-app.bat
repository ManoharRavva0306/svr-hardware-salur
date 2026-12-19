@echo off
title Sri Venkata Ramana Hardware & Plastic Ropes - Sync Server
echo ===============================================================
echo   Sri Venkata Ramana Hardware and Plastic Ropes
echo   Starting Unified Website + Mobile Sync Server...
echo ===============================================================
cd /d "%~dp0server"
if not exist ".env" (
  copy ".env.example" ".env" >nul
)
npm start
pause
