@echo off
title Build SVR Hardware Android APK
echo Building React Web Bundle + Syncing Capacitor + Compiling Android APK...
set "JAVA_HOME=C:\Program Files\Amazon Corretto\jdk17.0.16_8"
set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
cd /d "%~dp0web"
call npm run build
if errorlevel 1 exit /b 1
call npx cap sync android
if errorlevel 1 exit /b 1
cd /d "%~dp0web\android"
call gradlew.bat assembleDebug --no-daemon
if errorlevel 1 exit /b 1
copy /Y "%~dp0web\android\app\build\outputs\apk\debug\app-debug.apk" "%~dp0SVR-Hardware-Mobile.apk"
echo.
echo APK generated at: %~dp0SVR-Hardware-Mobile.apk
pause
