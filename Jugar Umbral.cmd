@echo off
setlocal
title Umbral - Partida local
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0scripts\jugar-local.ps1"
if errorlevel 1 pause
