import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from typing import List, Dict
from alpaca.data.historical import StockHistoricalDataClient
from alpaca.data.requests import StockBarsRequest
from alpaca.data.timeframe import TimeFrame
from sqlalchemy.orm import Session
from src.config import settings
from src.database import MarketData
import requests

class DataIngestion:
    def __init__(self):
        # Use IEX feed for paper trading accounts (free data)
        self.alpaca_client = StockHistoricalDataClient(
            settings.alpaca_api_key,
            settings.alpaca_secret_key,
            raw_data=False,
            url_override="https://data.alpaca.markets"
        )

    def calculate_technical_indicators(self, df: pd.DataFrame) -> pd.DataFrame:
        df = df.sort_values('timestamp')

        delta = df['close'].diff()
        gain = (delta.where(delta > 0, 0)).rolling(window=14).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=14).mean()
        rs = gain / loss
        df['rsi'] = 100 - (100 / (1 + rs))

        df['ma_20'] = df['close'].rolling(window=20).mean()
        df['ma_50'] = df['close'].rolling(window=50).mean()

        df['volatility'] = df['close'].pct_change().rolling(window=20).std() * np.sqrt(252)

        df['bb_middle'] = df['close'].rolling(window=20).mean()
        df['bb_std'] = df['close'].rolling(window=20).std()
        df['bb_upper'] = df['bb_middle'] + (df['bb_std'] * 2)
        df['bb_lower'] = df['bb_middle'] - (df['bb_std'] * 2)

        exp1 = df['close'].ewm(span=12, adjust=False).mean()
        exp2 = df['close'].ewm(span=26, adjust=False).mean()
        df['macd'] = exp1 - exp2
        df['signal_line'] = df['macd'].ewm(span=9, adjust=False).mean()

        return df.dropna()

    def fetch_market_data(self, symbols: List[str], days: int = 90) -> Dict[str, pd.DataFrame]:
        end_date = datetime.now()
        start_date = end_date - timedelta(days=days)

        results = {}
        for symbol in symbols:
            try:
                # Use IEX feed (free for paper trading accounts)
                request_params = StockBarsRequest(
                    symbol_or_symbols=symbol,
                    timeframe=TimeFrame.Hour,
                    start=start_date,
                    end=end_date,
                    feed="iex"  # Use IEX feed instead of SIP
                )

                bars = self.alpaca_client.get_stock_bars(request_params)
                df = bars.df

                if not df.empty:
                    df = df.reset_index()
                    df['symbol'] = symbol
                    df['timestamp'] = df['timestamp'].dt.tz_localize(None)
                    df = self.calculate_technical_indicators(df)
                    results[symbol] = df

            except Exception as e:
                print(f"Error fetching data for {symbol}: {str(e)}")

        return results

    def store_market_data(self, db: Session, data: Dict[str, pd.DataFrame]):
        for symbol, df in data.items():
            for _, row in df.iterrows():
                market_data = MarketData(
                    symbol=symbol,
                    timestamp=row['timestamp'],
                    open=float(row['open']),
                    high=float(row['high']),
                    low=float(row['low']),
                    close=float(row['close']),
                    volume=float(row['volume']),
                    rsi=float(row['rsi']) if pd.notna(row['rsi']) else None,
                    ma_20=float(row['ma_20']) if pd.notna(row['ma_20']) else None,
                    ma_50=float(row['ma_50']) if pd.notna(row['ma_50']) else None,
                    volatility=float(row['volatility']) if pd.notna(row['volatility']) else None,
                    bb_upper=float(row['bb_upper']) if pd.notna(row['bb_upper']) else None,
                    bb_lower=float(row['bb_lower']) if pd.notna(row['bb_lower']) else None,
                    macd=float(row['macd']) if pd.notna(row['macd']) else None,
                    signal_line=float(row['signal_line']) if pd.notna(row['signal_line']) else None
                )

                existing = db.query(MarketData).filter(
                    MarketData.symbol == symbol,
                    MarketData.timestamp == row['timestamp']
                ).first()

                if not existing:
                    db.add(market_data)

        db.commit()

    def fetch_news(self, query: str = "stock market", days: int = 7) -> List[Dict]:
        if not settings.news_api_key:
            return []

        end_date = datetime.now()
        start_date = end_date - timedelta(days=days)

        url = "https://newsapi.org/v2/everything"
        params = {
            "q": query,
            "from": start_date.strftime("%Y-%m-%d"),
            "to": end_date.strftime("%Y-%m-%d"),
            "language": "en",
            "sortBy": "relevancy",
            "pageSize": 100,
            "apiKey": settings.news_api_key
        }

        try:
            response = requests.get(url, params=params)
            response.raise_for_status()
            articles = response.json().get("articles", [])

            return [
                {
                    "title": article["title"],
                    "description": article.get("description", ""),
                    "content": article.get("content", ""),
                    "url": article["url"],
                    "published_at": article["publishedAt"],
                    "source": article["source"]["name"]
                }
                for article in articles if article.get("title")
            ]
        except Exception as e:
            print(f"Error fetching news: {str(e)}")
            return []
