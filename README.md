# NexusQuant Pro

An institutional-grade financial intelligence platform with real-time data engineering, XGBoost-driven quantitative forecasting, and Agentic RAG.

## Architecture

- **Web**: React 18 + TypeScript + TailwindCSS + Vite
- **Server**: Node.js + Express + TypeScript
- **ML Service**: Python + FastAPI + XGBoost + LangGraph
- **Databases**: PostgreSQL (time-series) + MongoDB Atlas (vector search)

## Quick Start

### Prerequisites

- Docker & Docker Compose
- Node.js 20+
- Python 3.11+
- AWS Account (for deployment)
- API Keys: Alpaca, NewsAPI, OpenAI

### Environment Setup

```bash
cp .env.example .env
# Edit .env with your API keys
```

### Local Development

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Services will be available at:
# - Web: http://localhost:3000
# - Server: http://localhost:3001
# - ML Service: http://localhost:8000
# - PostgreSQL: localhost:5432
# - MongoDB: localhost:27017
```

### Manual Setup (without Docker)

#### ML Service
```bash
cd ml-service
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
uvicorn src.main:app --reload --port 8000
```

#### Server
```bash
cd server
npm install
npm run dev
```

#### Web
```bash
cd web
npm install
npm run dev
```

## Data Ingestion

```bash
# Ingest market data
curl -X POST http://localhost:3001/api/ml/ingest/market-data \
  -H "Content-Type: application/json" \
  -d '{"symbols": ["AAPL", "GOOGL", "MSFT"], "days": 90}'

# Ingest news
curl -X POST http://localhost:3001/api/ml/ingest/news \
  -H "Content-Type: application/json" \
  -d '{"query": "stock market", "days": 7}'

# Train model
curl -X POST http://localhost:3001/api/ml/train \
  -H "Content-Type: application/json" \
  -d '{"symbols": ["AAPL", "GOOGL", "MSFT"]}'
```

## AWS Deployment

### Infrastructure Provisioning

```bash
cd terraform

# Initialize Terraform
terraform init

# Plan infrastructure
terraform plan -var="db_password=YOUR_SECURE_PASSWORD"

# Apply infrastructure
terraform apply -var="db_password=YOUR_SECURE_PASSWORD"
```

### CI/CD Setup

1. Create ECR repositories:
```bash
aws ecr create-repository --repository-name nexusquant-ml-service
aws ecr create-repository --repository-name nexusquant-server
aws ecr create-repository --repository-name nexusquant-web
```

2. Create App Runner services via AWS Console

3. Add GitHub Secrets:
   - `AWS_ACCESS_KEY_ID`
   - `AWS_SECRET_ACCESS_KEY`
   - `AWS_ACCOUNT_ID`
   - `APPRUNNER_SERVICE_ARN_ml-service`
   - `APPRUNNER_SERVICE_ARN_server`
   - `APPRUNNER_SERVICE_ARN_web`

4. Push to main branch to trigger deployment

## Features

### Data Engineering
- Real-time ingestion from Alpaca Markets
- Technical indicators: RSI, MA, MACD, Bollinger Bands
- News sentiment analysis with FinBERT

### Machine Learning
- XGBoost volatility prediction
- SHAP explainability
- Feature importance visualization

### AI Agent
- LangGraph orchestration
- Hybrid RAG (MongoDB Vector Search + PostgreSQL)
- Natural language investment queries

### Dashboard
- Real-time candlestick charts
- ML confidence gauges
- Feature importance waterfall
- AI chat interface

## Tech Stack Details

### Frontend
- React 19 with TypeScript
- TailwindCSS for styling
- Lightweight Charts for candlesticks
- Recharts for analytics
- Zustand for state management

### Backend
- Express.js with TypeScript
- PostgreSQL with pg driver
- MongoDB with Motor (async)
- Axios for ML service communication

### ML/AI
- FastAPI for high-performance API
- XGBoost for regression
- SHAP for explainability
- Transformers (FinBERT, Sentence-Transformers)
- LangChain + LangGraph for agents
- OpenAI GPT-4o-mini

### Infrastructure
- Docker & Docker Compose
- Terraform for IaC
- GitHub Actions for CI/CD
- AWS RDS (PostgreSQL)
- AWS App Runner
- MongoDB Atlas (Free Tier)

## Cost Optimization

- **AWS RDS**: t3.micro (Free Tier 12 months)
- **MongoDB Atlas**: M0 (Forever Free)
- **AWS App Runner**: $200 credits + minimal usage
- **OpenAI**: ~$5-10/month for GPT-4o-mini
- **Total**: ~$5-15/month after free tiers

## License

MIT
