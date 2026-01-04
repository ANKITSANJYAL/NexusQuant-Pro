from typing import List, Dict, Any, Annotated
from langchain_openai import ChatOpenAI
from langchain.prompts import ChatPromptTemplate
from langchain.schema import HumanMessage, SystemMessage
from langgraph.graph import Graph, StateGraph, END
from langgraph.prebuilt import ToolExecutor
from pymongo import MongoClient
from sqlalchemy import text
from sqlalchemy.orm import Session
import json
from src.config import settings
from src.database import get_db
from src.mongodb import get_sync_mongo_client

class InvestmentAgent:
    def __init__(self):
        self.llm = ChatOpenAI(
            model="gpt-4o-mini",
            temperature=0.1,
            api_key=settings.openai_api_key
        )
        self.graph = self._build_graph()

    def _build_graph(self) -> Graph:
        workflow = StateGraph(dict)

        workflow.add_node("analyze_query", self.analyze_query)
        workflow.add_node("search_news", self.search_news)
        workflow.add_node("query_database", self.query_database)
        workflow.add_node("synthesize", self.synthesize_response)

        workflow.set_entry_point("analyze_query")

        workflow.add_conditional_edges(
            "analyze_query",
            self.route_query,
            {
                "news": "search_news",
                "data": "query_database",
                "both": "search_news"
            }
        )

        workflow.add_edge("search_news", "synthesize")
        workflow.add_edge("query_database", "synthesize")
        workflow.add_edge("synthesize", END)

        return workflow.compile()

    def analyze_query(self, state: Dict) -> Dict:
        query = state["query"]

        prompt = ChatPromptTemplate.from_messages([
            SystemMessage(content="""You are an investment analysis assistant with access to a real-time financial database.

ALWAYS extract stock symbols from user queries. Common mappings:
- "Apple" → AAPL
- "Microsoft" → MSFT
- "Google" → GOOGL
- "Tesla" → TSLA
- "Amazon" → AMZN
- "Meta/Facebook" → META
- "Netflix" → NFLX

For investment questions and comparisons, ALWAYS use 'both' to get data AND news.
For pure news questions, use 'news'.
For pure data questions, use 'data'.

Respond with JSON: {"type": "news|data|both", "symbols": ["AAPL", "MSFT"], "intent": "comparison|outlook|analysis"}"""),
            HumanMessage(content=query)
        ])

        response = self.llm.invoke(prompt.format_messages())
        analysis = json.loads(response.content)

        state["analysis"] = analysis
        state["symbols"] = analysis.get("symbols", [])
        return state

    def route_query(self, state: Dict) -> str:
        return state["analysis"]["type"]

    def search_news(self, state: Dict) -> Dict:
        mongo_client = get_sync_mongo_client()
        db = mongo_client["nexusquant"]
        collection = db["news"]

        query = state["query"]
        symbols = state.get("symbols", [])

        # Build query without text search (use regex instead)
        search_query = {}
        if symbols:
            search_query["symbols"] = {"$in": symbols}
        else:
            # Use regex search on title and content instead of text index
            search_query["$or"] = [
                {"title": {"$regex": query, "$options": "i"}},
                {"description": {"$regex": query, "$options": "i"}},
                {"content": {"$regex": query, "$options": "i"}}
            ]

        try:
            news_articles = list(collection.find(search_query).limit(10).sort("published_at", -1))
        except Exception as e:
            print(f"Error searching news: {e}")
            news_articles = []

        state["news_results"] = [
            {
                "title": article.get("title", ""),
                "content": article.get("content", ""),
                "sentiment": article.get("sentiment", {}),
                "published_at": article.get("published_at", "")
            }
            for article in news_articles
        ]

        return state

    def query_database(self, state: Dict) -> Dict:
        db_gen = get_db()
        db = next(db_gen)

        symbols = state.get("symbols", [])

        try:
            if symbols:
                placeholders = ",".join([f"'{s}'" for s in symbols])
                query = text(f"""
                    SELECT
                        symbol,
                        timestamp,
                        close,
                        volume,
                        rsi,
                        volatility,
                        macd
                    FROM market_data
                    WHERE symbol IN ({placeholders})
                    ORDER BY timestamp DESC
                    LIMIT 50
                """)
            else:
                query = text("""
                    SELECT
                        symbol,
                        timestamp,
                        close,
                        volume,
                        rsi,
                        volatility,
                        macd
                    FROM market_data
                    ORDER BY timestamp DESC
                    LIMIT 50
                """)

            result = db.execute(query)
            data = result.fetchall()

            state["database_results"] = [
                {
                    "symbol": row[0],
                    "timestamp": str(row[1]),
                    "close": float(row[2]),
                    "volume": float(row[3]),
                    "rsi": float(row[4]) if row[4] else None,
                    "volatility": float(row[5]) if row[5] else None,
                    "macd": float(row[6]) if row[6] else None
                }
                for row in data
            ]
        finally:
            db.close()

        return state

    def synthesize_response(self, state: Dict) -> Dict:
        query = state["query"]
        news = state.get("news_results", [])
        data = state.get("database_results", [])
        intent = state.get("analysis", {}).get("intent", "analysis")

        # Build structured data context
        context = f"User Question: {query}\n\n"

        if data:
            context += "REAL MARKET DATA:\n"
            for row in data[:10]:
                vol_str = f"{row.get('volatility', 0)*100:.1f}%" if row.get('volatility') else 'N/A'
                rsi = row.get('rsi', 0)
                rsi_signal = "Overbought" if rsi > 70 else "Oversold" if rsi < 30 else "Neutral"
                macd = row.get('macd', 0)
                macd_signal = "Bullish" if macd > 0 else "Bearish"

                context += f"\n{row['symbol']}:\n"
                context += f"  Price: ${row['close']:.2f}\n"
                context += f"  Volatility: {vol_str}\n"
                context += f"  RSI: {rsi:.1f} ({rsi_signal})\n"
                context += f"  MACD: {macd:.3f} ({macd_signal})\n"

        if news:
            context += "\nNEWS SENTIMENT:\n"
            for article in news[:5]:
                sentiment = article.get('sentiment', {})
                if sentiment:
                    compound = sentiment.get('compound', 0)
                    sentiment_label = "Positive" if compound > 0.2 else "Negative" if compound < -0.2 else "Neutral"
                    context += f"- {article['title']} ({sentiment_label}: {compound:.2f})\n"

        # Determine query type
        is_comparison = intent == "comparison" or len(state.get("symbols", [])) > 1

        prompt = ChatPromptTemplate.from_messages([
            SystemMessage(content=f"""You are a decisive, data-driven financial analyst. You have access to REAL market data.

YOUR MISSION:
- Give SPECIFIC recommendations based on the actual numbers provided
- Make CLEAR choices when asked to compare
- Use the REAL data (prices, volatility, RSI, MACD, sentiment) in your analysis
- Be CONFIDENT and DECISIVE, not vague

RESPONSE RULES:
1. If comparing stocks: Pick the better one and explain why with numbers
2. Always cite actual metrics: "AAPL has 6.2% volatility vs MSFT's 5.1%"
3. Use the sentiment scores to assess market mood
4. Give a clear verdict: "I would choose X because..."
5. Keep it conversational but data-backed
6. No markdown formatting (**, *, ###)
7. Max 150 words

{"COMPARISON MODE: You MUST pick one and explain why with data." if is_comparison else "ANALYSIS MODE: Provide data-driven insights."}

Example good response:
"Based on the current data, I'd go with Microsoft. Here's why: MSFT is trading at $420 with just 5.1% volatility, while AAPL sits at $275 with higher 6.2% volatility. Microsoft's RSI is neutral at 45, suggesting room for growth, whereas Apple is approaching overbought at 68. The MACD also favors Microsoft with a bullish signal. News sentiment is similar for both. For stability with upside potential, Microsoft is the smarter pick right now."
"""),
            HumanMessage(content=context)
        ])

        response = self.llm.invoke(prompt.format_messages())

        # Clean up the response - remove markdown formatting
        clean_response = response.content.replace('**', '').replace('*', '').replace('#', '').strip()

        state["response"] = clean_response

        return state

    def query(self, question: str) -> str:
        initial_state = {"query": question}
        final_state = self.graph.invoke(initial_state)
        return final_state.get("response", "Unable to generate response")
