@echo off
cd /d "%~dp0"
if not exist "server\out" mkdir "server\out"
javac -d "server\out" "server\CompilerServer.java"
if errorlevel 1 exit /b 1
start "" "http://127.0.0.1:8080"
java -cp "server\out" CompilerServer 8080
