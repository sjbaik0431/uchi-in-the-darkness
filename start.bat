@echo off
chcp 65001 >nul
title 우치 인 더 다크니스
cd /d "%~dp0"
echo.
echo   우치 인 더 다크니스 — 로컬 서버를 시작합니다.
echo   브라우저가 열리지 않으면 직접 접속하세요:  http://localhost:8777
echo.
start "" http://localhost:8777
python -m http.server 8777
