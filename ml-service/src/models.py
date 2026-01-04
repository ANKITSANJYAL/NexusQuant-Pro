import xgboost as xgb
import pandas as pd
import numpy as np
from typing import Dict, List, Tuple
from sqlalchemy.orm import Session
from datetime import datetime
import json
import shap
from src.database import MarketData, VolatilityPrediction
from src.config import settings
import os

class VolatilityPredictor:
    def __init__(self):
        self.model = None
        self.feature_names = [
            'rsi', 'ma_20', 'ma_50', 'volatility',
            'bb_upper', 'bb_lower', 'macd', 'signal_line',
            'volume', 'price_change', 'sentiment_score'
        ]

    def prepare_features(self, df: pd.DataFrame, sentiment_score: float = 0.0) -> pd.DataFrame:
        df = df.copy()
        df['price_change'] = df['close'].pct_change()
        df['sentiment_score'] = sentiment_score

        features = df[self.feature_names].copy()
        return features.dropna()

    def train_model(self, db: Session, symbols: List[str]) -> Dict:
        data_frames = []

        for symbol in symbols:
            records = db.query(MarketData).filter(
                MarketData.symbol == symbol
            ).order_by(MarketData.timestamp).all()

            if records:
                df = pd.DataFrame([{
                    'rsi': r.rsi,
                    'ma_20': r.ma_20,
                    'ma_50': r.ma_50,
                    'volatility': r.volatility,
                    'bb_upper': r.bb_upper,
                    'bb_lower': r.bb_lower,
                    'macd': r.macd,
                    'signal_line': r.signal_line,
                    'volume': r.volume,
                    'close': r.close
                } for r in records])

                df['price_change'] = df['close'].pct_change()
                df['sentiment_score'] = 0.0
                df['future_volatility'] = df['volatility'].shift(-16)

                data_frames.append(df)

        if not data_frames:
            return {"error": "No training data available"}

        combined_df = pd.concat(data_frames, ignore_index=True)
        combined_df = combined_df.dropna()

        X = combined_df[self.feature_names]
        y = combined_df['future_volatility']

        split_idx = int(len(X) * 0.8)
        X_train, X_test = X[:split_idx], X[split_idx:]
        y_train, y_test = y[:split_idx], y[split_idx:]

        self.model = xgb.XGBRegressor(
            n_estimators=100,
            max_depth=6,
            learning_rate=0.1,
            objective='reg:squarederror',
            random_state=42
        )

        self.model.fit(X_train, y_train)

        train_score = self.model.score(X_train, y_train)
        test_score = self.model.score(X_test, y_test)

        os.makedirs("models", exist_ok=True)
        self.model.save_model(settings.model_path)

        return {
            "status": "success",
            "train_score": float(train_score),
            "test_score": float(test_score),
            "samples_trained": len(X_train)
        }

    def load_model(self):
        if os.path.exists(settings.model_path):
            self.model = xgb.XGBRegressor()
            self.model.load_model(settings.model_path)
            return True
        return False

    def predict(self, features: pd.DataFrame) -> Tuple[float, Dict]:
        if self.model is None:
            if not self.load_model():
                raise ValueError("Model not trained or loaded")

        prediction = self.model.predict(features)[0]

        explainer = shap.TreeExplainer(self.model)
        shap_values = explainer.shap_values(features)

        feature_importance = {}
        for i, feature_name in enumerate(self.feature_names):
            feature_importance[feature_name] = float(shap_values[0][i])

        sorted_importance = dict(
            sorted(feature_importance.items(), key=lambda x: abs(x[1]), reverse=True)
        )

        return float(prediction), sorted_importance

    def predict_for_symbol(self, db: Session, symbol: str, sentiment_score: float = 0.0) -> Dict:
        recent_data = db.query(MarketData).filter(
            MarketData.symbol == symbol
        ).order_by(MarketData.timestamp.desc()).limit(50).all()

        if not recent_data:
            return {"error": f"No data available for {symbol}"}

        df = pd.DataFrame([{
            'rsi': r.rsi,
            'ma_20': r.ma_20,
            'ma_50': r.ma_50,
            'volatility': r.volatility,
            'bb_upper': r.bb_upper,
            'bb_lower': r.bb_lower,
            'macd': r.macd,
            'signal_line': r.signal_line,
            'volume': r.volume,
            'close': r.close
        } for r in reversed(recent_data)])

        features = self.prepare_features(df, sentiment_score)

        if features.empty:
            return {"error": "Insufficient data for prediction"}

        latest_features = features.tail(1)
        predicted_volatility, feature_importance = self.predict(latest_features)

        confidence = min(0.95, max(0.6, 1.0 - abs(predicted_volatility - df['volatility'].iloc[-1])))

        prediction_record = VolatilityPrediction(
            symbol=symbol,
            predicted_volatility=predicted_volatility,
            confidence=confidence,
            feature_importance=json.dumps(feature_importance)
        )
        db.add(prediction_record)
        db.commit()

        return {
            "symbol": symbol,
            "predicted_volatility": predicted_volatility,
            "current_volatility": float(df['volatility'].iloc[-1]),
            "confidence": confidence,
            "feature_importance": feature_importance,
            "timestamp": datetime.utcnow().isoformat()
        }
