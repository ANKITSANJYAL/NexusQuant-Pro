@echo off
setlocal enabledelayedexpansion

echo ================================================
echo NexusQuant Pro - Setup Script
echo ================================================
echo.

if not exist .env (
    echo Creating .env file from .env.example...
    copy .env.example .env
    echo.
    echo WARNING: Please edit .env file with your API keys before continuing
    pause
    exit /b 1
)

echo Checking prerequisites...

where docker >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Docker not found. Please install Docker Desktop.
    pause
    exit /b 1
)

where docker-compose >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Docker Compose not found. Please install Docker Compose.
    pause
    exit /b 1
)

echo Prerequisites check passed!
echo.

set /p START="Do you want to start the services with Docker? (y/n): "
if /i "!START!"=="y" (
    echo Starting Docker services...
    docker-compose up -d

    echo.
    echo Waiting for services to be ready...
    timeout /t 10 /nobreak

    echo.
    echo Services started!
    echo.
    echo Service URLs:
    echo   - Web Dashboard: http://localhost:3000
    echo   - API Gateway:   http://localhost:3001
    echo   - ML Service:    http://localhost:8000
    echo.
    echo Database URLs:
    echo   - PostgreSQL:    localhost:5432
    echo   - MongoDB:       localhost:27017
    echo.

    echo Setup complete! Visit http://localhost:3000 to access the dashboard.
    echo.
    echo Useful commands:
    echo   - View logs:       docker-compose logs -f
    echo   - Stop services:   docker-compose down
    echo   - Restart:         docker-compose restart
) else (
    echo.
    echo Manual setup instructions:
    echo.
    echo 1. ML Service:
    echo    cd ml-service
    echo    python -m venv .venv
    echo    .venv\Scripts\activate
    echo    pip install -r requirements.txt
    echo    uvicorn src.main:app --reload --port 8000
    echo.
    echo 2. Server (in new terminal^):
    echo    cd server
    echo    npm install
    echo    npm run dev
    echo.
    echo 3. Web (in new terminal^):
    echo    cd web
    echo    npm install
    echo    npm run dev
)

pause
