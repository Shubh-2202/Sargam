@echo off
REM Starts the bundled MongoDB (persistent data in .mongo-memory\data)
set MONGO="%USERPROFILE%\.cache\mongodb-binaries\mongod-x64-win32-7.0.24.exe"
if not exist %MONGO% (
  echo MongoDB binary not found. Install MongoDB or set MONGODB_URI in backend\.env
  exit /b 1
)
%MONGO% --dbpath "%~dp0.mongo-memory\data" --port 27017 --bind_ip 127.0.0.1 --logpath "%~dp0.mongo-memory\mongod.log" --logappend
