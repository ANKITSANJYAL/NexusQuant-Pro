import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface MarketData {
  symbol: string;
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  rsi?: number;
  ma_20?: number;
  ma_50?: number;
  volatility?: number;
  bb_upper?: number;
  bb_lower?: number;
  macd?: number;
  signal_line?: number;
}

export interface VolatilityPrediction {
  symbol: string;
  predicted_volatility: number;
  current_volatility: number;
  confidence: number;
  feature_importance: Record<string, number>;
  timestamp: string;
}

export const marketApi = {
  getSymbols: () => api.get<{ symbol: string }[]>('/market/symbols'),
  getLatestData: (symbol: string, limit = 100) =>
    api.get<MarketData[]>(`/market/${symbol}/latest`, { params: { limit } }),
  getDataRange: (symbol: string, start: string, end: string) =>
    api.get<MarketData[]>(`/market/${symbol}/range`, { params: { start, end } }),
  getAggregatedData: (symbol: string, timeframe: string, days: number) =>
    api.get<MarketData[]>(`/market/${symbol}/aggregated`, { params: { timeframe, days } }),
  getCompanyName: (symbol: string) =>
    api.get<{ symbol: string; name: string; found: boolean }>(`/market/company/${symbol}`),
};

export const mlApi = {
  ingestMarketData: (symbols: string[], days = 90) =>
    api.post('/ml/ingest/market-data', { symbols, days }),
  ingestNews: (query = 'stock market', days = 7) =>
    api.post('/ml/ingest/news', { query, days }),
  trainModel: (symbols: string[]) => api.post('/ml/train', { symbols }),
  predictVolatility: (symbol: string, sentiment_score = 0.0) =>
    api.post<VolatilityPrediction>('/ml/predict', { symbol, sentiment_score }),
  analyzeSentiment: (text: string) => api.post('/ml/sentiment', { text }),
  getPredictions: (symbol: string, limit = 10) =>
    api.get<VolatilityPrediction[]>(`/ml/predictions/${symbol}`, { params: { limit } }),
};

export const agentApi = {
  query: (question: string) => api.post<{ response: string }>('/agent/query', { question }),
};
