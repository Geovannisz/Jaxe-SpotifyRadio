@echo off
setlocal DisableDelayedExpansion
set "NODE_OPTIONS="
set "NODE_PATH="
if exist "%~dp0node.exe" (
    "%~dp0node.exe" "%~dp0engine\Install.mjs" %*
    exit /b
)
node "%~dp0Install.mjs" %*
exit /b
