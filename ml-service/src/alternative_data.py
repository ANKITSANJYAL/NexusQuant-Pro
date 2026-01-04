import requests
import praw
from fredapi import Fred
from datetime import datetime, timedelta
from typing import List, Dict, Optional
from bs4 import BeautifulSoup
import pandas as pd
from src.config import settings
import time

class GDELTClient:
    """GDELT (Global Database of Events, Language, and Tone) client for real-time global news events"""

    def __init__(self):
        self.base_url = "https://api.gdeltproject.org/api/v2/doc/doc"

    def fetch_events(self, query: str, hours: int = 24, max_records: int = 250) -> List[Dict]:
        """
        Fetch news events from GDELT

        Args:
            query: Search query (e.g., "Apple stock", "Federal Reserve")
            hours: Number of hours to look back
            max_records: Maximum number of records to return
        """
        end_time = datetime.utcnow()
        start_time = end_time - timedelta(hours=hours)

        params = {
            "query": query,
            "mode": "artlist",
            "maxrecords": max_records,
            "format": "json",
            "startdatetime": start_time.strftime("%Y%m%d%H%M%S"),
            "enddatetime": end_time.strftime("%Y%m%d%H%M%S"),
        }

        try:
            response = requests.get(self.base_url, params=params, timeout=30)
            response.raise_for_status()
            data = response.json()

            articles = data.get("articles", [])

            processed_articles = []
            for article in articles:
                processed_articles.append({
                    "title": article.get("title", ""),
                    "url": article.get("url", ""),
                    "seendate": article.get("seendate", ""),
                    "socialimage": article.get("socialimage", ""),
                    "domain": article.get("domain", ""),
                    "language": article.get("language", ""),
                    "tone": float(article.get("tone", 0)),
                    "source": "gdelt",
                    "published_at": self._parse_gdelt_date(article.get("seendate", "")),
                })

            return processed_articles

        except Exception as e:
            print(f"Error fetching GDELT data: {e}")
            return []

    def _parse_gdelt_date(self, date_str: str) -> Optional[datetime]:
        """Parse GDELT date format (YYYYMMDDHHMMSS)"""
        try:
            return datetime.strptime(date_str, "%Y%m%d%H%M%S")
        except:
            return datetime.utcnow()


class RedditSentimentClient:
    """Reddit sentiment analysis for financial subreddits"""

    def __init__(self):
        self.reddit = None
        if settings.reddit_client_id and settings.reddit_client_secret:
            try:
                self.reddit = praw.Reddit(
                    client_id=settings.reddit_client_id,
                    client_secret=settings.reddit_client_secret,
                    user_agent="NexusQuant/1.0"
                )
            except Exception as e:
                print(f"Reddit client initialization failed: {e}")

    def fetch_posts(self, subreddit: str = "wallstreetbets", query: Optional[str] = None, limit: int = 100) -> List[Dict]:
        """
        Fetch posts from financial subreddits

        Args:
            subreddit: Subreddit name (wallstreetbets, stocks, investing, etc.)
            query: Optional search query
            limit: Number of posts to fetch
        """
        if not self.reddit:
            return []

        try:
            sub = self.reddit.subreddit(subreddit)
            posts = []

            if query:
                search_results = sub.search(query, limit=limit, time_filter="day")
            else:
                search_results = sub.hot(limit=limit)

            for post in search_results:
                posts.append({
                    "title": post.title,
                    "selftext": post.selftext,
                    "score": post.score,
                    "upvote_ratio": post.upvote_ratio,
                    "num_comments": post.num_comments,
                    "created_utc": datetime.fromtimestamp(post.created_utc),
                    "url": post.url,
                    "author": str(post.author),
                    "subreddit": subreddit,
                    "source": "reddit"
                })

            return posts

        except Exception as e:
            print(f"Error fetching Reddit data: {e}")
            return []

    def get_trending_tickers(self, subreddit: str = "wallstreetbets", limit: int = 50) -> Dict[str, int]:
        """Extract trending stock tickers from subreddit"""
        import re

        posts = self.fetch_posts(subreddit, limit=limit)
        ticker_counts = {}

        ticker_pattern = r'\b[A-Z]{1,5}\b'

        common_words = {
            "THE", "AND", "FOR", "ARE", "BUT", "NOT", "YOU", "ALL", "CAN",
            "HER", "WAS", "ONE", "OUR", "OUT", "DAY", "GET", "HAS", "HIM",
            "HIS", "HOW", "ITS", "MAY", "NEW", "NOW", "OLD", "SEE", "TWO",
            "WAY", "WHO", "BOY", "DID", "GOT", "LET", "PUT", "SAY", "SHE",
            "TOO", "USE", "WON", "YES", "YET", "YOLO", "WSB", "DD", "IMO"
        }

        for post in posts:
            text = f"{post['title']} {post['selftext']}"
            tickers = re.findall(ticker_pattern, text)

            for ticker in tickers:
                if ticker not in common_words and len(ticker) <= 5:
                    ticker_counts[ticker] = ticker_counts.get(ticker, 0) + 1

        return dict(sorted(ticker_counts.items(), key=lambda x: x[1], reverse=True)[:20])


class FREDClient:
    """Federal Reserve Economic Data (FRED) client for macroeconomic indicators"""

    def __init__(self):
        self.fred = None
        if settings.fred_api_key:
            try:
                self.fred = Fred(api_key=settings.fred_api_key)
            except Exception as e:
                print(f"FRED client initialization failed: {e}")

    def get_indicator(self, series_id: str, days: int = 365) -> pd.DataFrame:
        """
        Fetch economic indicator data

        Popular series IDs:
        - DGS10: 10-Year Treasury Rate
        - UNRATE: Unemployment Rate
        - CPIAUCSL: Consumer Price Index
        - FEDFUNDS: Federal Funds Rate
        - GDP: Gross Domestic Product
        - DEXUSEU: USD/EUR Exchange Rate
        - VIXCLS: VIX Volatility Index
        """
        if not self.fred:
            return pd.DataFrame()

        try:
            start_date = datetime.now() - timedelta(days=days)
            data = self.fred.get_series(series_id, observation_start=start_date)

            df = pd.DataFrame({
                'date': data.index,
                'value': data.values,
                'series_id': series_id
            })

            return df

        except Exception as e:
            print(f"Error fetching FRED data for {series_id}: {e}")
            return pd.DataFrame()

    def get_multiple_indicators(self, series_ids: List[str], days: int = 365) -> Dict[str, pd.DataFrame]:
        """Fetch multiple economic indicators"""
        results = {}

        for series_id in series_ids:
            df = self.get_indicator(series_id, days)
            if not df.empty:
                results[series_id] = df
            time.sleep(0.1)  # Rate limiting

        return results

    def get_market_indicators(self) -> Dict[str, float]:
        """Get latest values for key market indicators"""
        indicators = {
            "treasury_10y": "DGS10",
            "treasury_2y": "DGS2",
            "fed_funds_rate": "FEDFUNDS",
            "vix": "VIXCLS",
            "usd_eur": "DEXUSEU",
        }

        results = {}
        for name, series_id in indicators.items():
            try:
                data = self.fred.get_series(series_id, observation_start=datetime.now() - timedelta(days=30))
                if not data.empty:
                    results[name] = float(data.iloc[-1])
                time.sleep(0.1)
            except Exception as e:
                print(f"Error fetching {name}: {e}")
                results[name] = None

        return results


class AlternativeDataAggregator:
    """Aggregate data from all alternative sources"""

    def __init__(self):
        self.gdelt = GDELTClient()
        self.reddit = RedditSentimentClient()
        self.fred = FREDClient()

    def fetch_all_news(self, query: str, hours: int = 24) -> List[Dict]:
        """Fetch news from both GDELT and NewsAPI"""
        all_articles = []

        # GDELT
        gdelt_articles = self.gdelt.fetch_events(query, hours)
        all_articles.extend(gdelt_articles)

        return all_articles

    def fetch_social_sentiment(self, ticker: str) -> Dict:
        """Fetch social media sentiment for a ticker"""
        reddit_posts = self.reddit.fetch_posts("wallstreetbets", query=ticker, limit=50)

        if not reddit_posts:
            return {"source": "reddit", "posts": [], "avg_score": 0, "total_mentions": 0}

        total_score = sum(p["score"] for p in reddit_posts)
        avg_score = total_score / len(reddit_posts) if reddit_posts else 0

        return {
            "source": "reddit",
            "posts": reddit_posts[:10],  # Top 10
            "avg_score": avg_score,
            "total_mentions": len(reddit_posts),
            "avg_upvote_ratio": sum(p["upvote_ratio"] for p in reddit_posts) / len(reddit_posts) if reddit_posts else 0
        }

    def get_market_context(self) -> Dict:
        """Get comprehensive market context from economic indicators"""
        indicators = self.fred.get_market_indicators()

        # Calculate yield curve (10Y - 2Y)
        if indicators.get("treasury_10y") and indicators.get("treasury_2y"):
            indicators["yield_curve"] = indicators["treasury_10y"] - indicators["treasury_2y"]

        return {
            "economic_indicators": indicators,
            "timestamp": datetime.utcnow().isoformat()
        }
