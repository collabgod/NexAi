@echo off
chcp 65001 >nul
cls
echo ========================================
echo   NexAi - Startup Script
echo ========================================
echo.

echo [1/4] Checking backend dependencies...
cd backend
pip show sqlalchemy >nul 2>&1
if %errorlevel% neq 0 (
    echo Installing backend dependencies...
    pip install -r requirements.txt
) else (
    echo Backend dependencies OK
)

echo.
echo [2/4] Checking MinIO connection...
pip show minio >nul 2>&1
if %errorlevel% neq 0 (
    echo Installing MinIO client...
    pip install minio
) else (
    echo MinIO client OK
)

echo.
echo [3/4] Starting backend server (Port 8000)...
start "NexAi Backend" cmd /k "python server.py"

echo.
echo [4/4] Waiting for backend startup...
timeout /t 3 /nobreak >nul

cd ..
echo.
echo Starting frontend server (Port 5173)...
start "NexAi Frontend" cmd /k "npm run dev"

echo.
echo ========================================
echo   Services Started Successfully!
echo ========================================
echo.
echo Backend API:  http://localhost:8000
echo Frontend:     http://localhost:5173
echo API Docs:     http://localhost:8000/docs
echo MinIO Console: http://localhost:9001
echo.
echo Default Admin Account:
echo   Username: admin
echo   Password: admin123
echo.
echo MinIO Console Account:
echo   Username: admin
echo   Password: password123
echo.
echo Press any key to exit...
pause >nul
