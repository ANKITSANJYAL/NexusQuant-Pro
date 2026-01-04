#!/bin/bash

set -e

echo "🚀 NexusQuant Pro - Setup Script"
echo "=================================="
echo ""

if [ ! -f .env ]; then
    echo "📝 Creating .env file from .env.example..."
    cp .env.example .env
    echo "⚠️  Please edit .env file with your API keys before continuing"
    exit 1
fi

echo "🔍 Checking prerequisites..."

if ! command -v docker &> /dev/null; then
    echo "❌ Docker not found. Please install Docker Desktop."
    exit 1
fi

if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose not found. Please install Docker Compose."
    exit 1
fi

echo "✅ Prerequisites check passed!"
echo ""

read -p "Do you want to start the services with Docker? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "🐳 Starting Docker services..."
    docker-compose up -d

    echo ""
    echo "⏳ Waiting for services to be ready..."
    sleep 10

    echo ""
    echo "✅ Services started!"
    echo ""
    echo "📊 Service URLs:"
    echo "  - Web Dashboard: http://localhost:3000"
    echo "  - API Gateway:   http://localhost:3001"
    echo "  - ML Service:    http://localhost:8000"
    echo ""
    echo "🗄️  Database URLs:"
    echo "  - PostgreSQL:    localhost:5432"
    echo "  - MongoDB:       localhost:27017"
    echo ""

    read -p "Do you want to ingest sample data? (y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo ""
        echo "📥 Ingesting market data for AAPL, GOOGL, MSFT..."
        curl -X POST http://localhost:3001/api/ml/ingest/market-data \
          -H "Content-Type: application/json" \
          -d '{"symbols": ["AAPL", "GOOGL", "MSFT", "TSLA", "AMZN"], "days": 90}'

        echo ""
        echo "📰 Ingesting news data..."
        curl -X POST http://localhost:3001/api/ml/ingest/news \
          -H "Content-Type: application/json" \
          -d '{"query": "stock market technology", "days": 7}'

        echo ""
        echo "🤖 Training ML model..."
        curl -X POST http://localhost:3001/api/ml/train \
          -H "Content-Type: application/json" \
          -d '{"symbols": ["AAPL", "GOOGL", "MSFT", "TSLA", "AMZN"]}'

        echo ""
        echo "✅ Data ingestion complete!"
    fi

    echo ""
    echo "🎉 Setup complete! Visit http://localhost:3000 to access the dashboard."
    echo ""
    echo "📚 Useful commands:"
    echo "  - View logs:       docker-compose logs -f"
    echo "  - Stop services:   docker-compose down"
    echo "  - Restart:         docker-compose restart"
else
    echo ""
    echo "Manual setup instructions:"
    echo ""
    echo "1. ML Service:"
    echo "   cd ml-service"
    echo "   python -m venv .venv"
    echo "   source .venv/bin/activate"
    echo "   pip install -r requirements.txt"
    echo "   uvicorn src.main:app --reload --port 8000"
    echo ""
    echo "2. Server (in new terminal):"
    echo "   cd server"
    echo "   npm install"
    echo "   npm run dev"
    echo ""
    echo "3. Web (in new terminal):"
    echo "   cd web"
    echo "   npm install"
    echo "   npm run dev"
fi
