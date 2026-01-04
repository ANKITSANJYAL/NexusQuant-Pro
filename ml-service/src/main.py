from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional
from pydantic import BaseModel
from datetime import datetime

from src.database import init_db, get_db
from src.mongodb import connect_mongo, close_mongo
from src.ingestion import DataIngestion
from src.nlp import SentimentAnalyzer, EmbeddingGenerator
from src.models import VolatilityPredictor
from src.agent import InvestmentAgent
from src.alternative_data import AlternativeDataAggregator
from src.sp500_tickers import SP500_TICKERS
from src.company_names import COMPANY_NAMES

app = FastAPI(title="NexusQuant Pro ML Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

sentiment_analyzer = SentimentAnalyzer()
embedding_generator = EmbeddingGenerator()
volatility_predictor = VolatilityPredictor()
investment_agent = InvestmentAgent()
alt_data = AlternativeDataAggregator()

@app.on_event("startup")
async def startup_event():
    init_db()
    await connect_mongo()

@app.on_event("shutdown")
async def shutdown_event():
    await close_mongo()

class IngestRequest(BaseModel):
    symbols: List[str]
    days: int = 90

class TrainRequest(BaseModel):
    symbols: List[str]

class PredictRequest(BaseModel):
    symbol: str
    sentiment_score: Optional[float] = 0.0

class NewsRequest(BaseModel):
    query: str = "stock market"
    days: int = 7

class SentimentRequest(BaseModel):
    text: str

class AgentRequest(BaseModel):
    question: str

@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "ml-service"}

@app.post("/ingest/market-data")
async def ingest_market_data(
    request: IngestRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    ingestion = DataIngestion()
    data = ingestion.fetch_market_data(request.symbols, request.days)

    if data:
        ingestion.store_market_data(db, data)
        return {
            "status": "success",
            "symbols": list(data.keys()),
            "records": sum(len(df) for df in data.values())
        }
    else:
        raise HTTPException(status_code=500, detail="Failed to fetch market data")

class BatchIngestRequest(BaseModel):
    batch_size: int = 50
    days: int = 90
    start_index: int = 0
    end_index: Optional[int] = None

@app.post("/ingest/sp500-batch")
async def ingest_sp500_batch(
    request: BatchIngestRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """Ingest S&P 500 stocks in batches to avoid API rate limits"""
    end_idx = request.end_index or len(SP500_TICKERS)
    batch_tickers = SP500_TICKERS[request.start_index:end_idx]

    total_batches = (len(batch_tickers) + request.batch_size - 1) // request.batch_size

    def process_batch():
        ingestion = DataIngestion()
        total_records = 0
        successful_symbols = []
        failed_symbols = []

        for i in range(0, len(batch_tickers), request.batch_size):
            batch = batch_tickers[i:i + request.batch_size]
            try:
                data = ingestion.fetch_market_data(batch, request.days)
                if data:
                    ingestion.store_market_data(db, data)
                    total_records += sum(len(df) for df in data.values())
                    successful_symbols.extend(data.keys())
                else:
                    failed_symbols.extend(batch)
            except Exception as e:
                print(f"Batch {i//request.batch_size + 1} failed: {str(e)}")
                failed_symbols.extend(batch)

        print(f"Batch ingestion complete: {len(successful_symbols)} successful, {len(failed_symbols)} failed, {total_records} total records")

    background_tasks.add_task(process_batch)

    return {
        "status": "processing",
        "total_tickers": len(batch_tickers),
        "total_batches": total_batches,
        "batch_size": request.batch_size,
        "message": f"Processing {len(batch_tickers)} tickers in background"
    }

@app.get("/tickers/sp500")
async def get_sp500_tickers():
    """Get list of all S&P 500 tickers"""
    return {
        "tickers": SP500_TICKERS,
        "count": len(SP500_TICKERS)
    }

@app.get("/tickers/available")
async def get_available_tickers(db: Session = Depends(get_db)):
    """Get list of tickers with data in the database"""
    from src.database import MarketData
    from sqlalchemy import distinct

    result = db.query(distinct(MarketData.symbol)).all()
    tickers = [row[0] for row in result]

    return {
        "tickers": sorted(tickers),
        "count": len(tickers)
    }

@app.get("/company/{symbol}")
async def get_company_name(symbol: str):
    """Get full company name for a ticker symbol"""
    company_name = COMPANY_NAMES.get(symbol.upper())
    if not company_name:
        return {"symbol": symbol.upper(), "name": symbol.upper(), "found": False}
    return {"symbol": symbol.upper(), "name": company_name, "found": True}

@app.post("/ingest/news")
async def ingest_news(request: NewsRequest, db: Session = Depends(get_db)):
    from src.mongodb import get_mongo_db

    ingestion = DataIngestion()
    articles = ingestion.fetch_news(request.query, request.days)

    if not articles:
        return {"status": "success", "count": 0, "message": "No articles found"}

    mongo_db = get_mongo_db()
    collection = mongo_db["news"]

    for article in articles:
        text = f"{article['title']} {article['description']}"
        sentiment = sentiment_analyzer.analyze(text)
        embedding = embedding_generator.generate_embedding(text)

        article["sentiment"] = sentiment
        article["embedding"] = embedding
        article["ingested_at"] = datetime.utcnow()

        await collection.update_one(
            {"url": article["url"]},
            {"$set": article},
            upsert=True
        )

    return {"status": "success", "count": len(articles)}

@app.post("/train")
async def train_model(request: TrainRequest, db: Session = Depends(get_db)):
    result = volatility_predictor.train_model(db, request.symbols)

    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])

    return result

@app.post("/predict")
async def predict_volatility(request: PredictRequest, db: Session = Depends(get_db)):
    result = volatility_predictor.predict_for_symbol(
        db,
        request.symbol,
        request.sentiment_score
    )

    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])

    return result

@app.post("/sentiment")
async def analyze_sentiment(request: SentimentRequest):
    sentiment = sentiment_analyzer.analyze(request.text)
    return {"sentiment": sentiment}

@app.post("/agent/query")
async def agent_query(request: AgentRequest):
    try:
        response = investment_agent.query(request.question)
        return {"response": response}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/predictions/{symbol}")
async def get_predictions(symbol: str, limit: int = 10, db: Session = Depends(get_db)):
    from src.database import VolatilityPrediction

    predictions = db.query(VolatilityPrediction).filter(
        VolatilityPrediction.symbol == symbol
    ).order_by(VolatilityPrediction.timestamp.desc()).limit(limit).all()

    return [
        {
            "timestamp": pred.timestamp.isoformat(),
            "predicted_volatility": pred.predicted_volatility,
            "confidence": pred.confidence,
            "feature_importance": pred.feature_importance
        }
        for pred in predictions
    ]

# Alternative Data Endpoints

class GDELTRequest(BaseModel):
    query: str
    hours: int = 24
    max_records: int = 250

class RedditRequest(BaseModel):
    ticker: Optional[str] = None
    subreddit: str = "wallstreetbets"
    limit: int = 50

class FREDRequest(BaseModel):
    series_ids: List[str]
    days: int = 365

@app.post("/ingest/gdelt")
async def ingest_gdelt(request: GDELTRequest):
    """Ingest news from GDELT (Global Database of Events, Language, and Tone)"""
    from src.mongodb import get_mongo_db

    articles = alt_data.gdelt.fetch_events(request.query, request.hours, request.max_records)

    if not articles:
        return {"status": "success", "count": 0, "message": "No GDELT articles found"}

    mongo_db = get_mongo_db()
    collection = mongo_db["news"]

    for article in articles:
        # Add sentiment and embeddings
        text = article["title"]
        sentiment = sentiment_analyzer.analyze(text)
        embedding = embedding_generator.generate_embedding(text)

        article["sentiment"] = sentiment
        article["embedding"] = embedding
        article["ingested_at"] = datetime.utcnow()

        await collection.update_one(
            {"url": article["url"]},
            {"$set": article},
            upsert=True
        )

    return {"status": "success", "count": len(articles), "source": "gdelt"}

@app.post("/social/reddit")
async def get_reddit_sentiment(request: RedditRequest):
    """Get Reddit sentiment and trending tickers"""
    if request.ticker:
        sentiment_data = alt_data.fetch_social_sentiment(request.ticker)
        return sentiment_data
    else:
        trending = alt_data.reddit.get_trending_tickers(request.subreddit, request.limit)
        return {"trending_tickers": trending, "source": "reddit", "subreddit": request.subreddit}

@app.get("/economic/indicators")
async def get_economic_indicators():
    """Get latest economic indicators from FRED"""
    context = alt_data.get_market_context()
    return context

@app.post("/economic/series")
async def get_fred_series(request: FREDRequest):
    """Get specific FRED economic data series"""
    data = alt_data.fred.get_multiple_indicators(request.series_ids, request.days)

    result = {}
    for series_id, df in data.items():
        if not df.empty:
            result[series_id] = {
                "data": df.to_dict(orient="records"),
                "latest_value": float(df.iloc[-1]["value"]),
                "latest_date": df.iloc[-1]["date"].isoformat()
            }

    return result

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
