import os
from typing import Optional
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    database_url: str = os.getenv("DATABASE_URL", "postgresql://postgres:password@localhost:5432/nexusquant")
    mongodb_uri: str = os.getenv("MONGODB_URI", "mongodb://localhost:27017/nexusquant")
    alpaca_api_key: str = os.getenv("ALPACA_API_KEY", "")
    alpaca_secret_key: str = os.getenv("ALPACA_SECRET_KEY", "")
    alpaca_base_url: str = os.getenv("ALPACA_BASE_URL", "https://paper-api.alpaca.markets")
    news_api_key: str = os.getenv("NEWS_API_KEY", "")
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")

    # Alternative data sources
    reddit_client_id: str = os.getenv("REDDIT_CLIENT_ID", "")
    reddit_client_secret: str = os.getenv("REDDIT_CLIENT_SECRET", "")
    fred_api_key: str = os.getenv("FRED_API_KEY", "")

    model_path: str = "models/xgboost_volatility.json"
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    finbert_model: str = "ProsusAI/finbert"

    class Config:
        env_file = ".env"

settings = Settings()
