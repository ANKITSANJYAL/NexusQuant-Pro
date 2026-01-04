import axios, { AxiosInstance } from 'axios';
import { config } from './config';

class MLServiceClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: config.mlService.url,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async ingestMarketData(symbols: string[], days: number = 90) {
    const response = await this.client.post('/ingest/market-data', { symbols, days });
    return response.data;
  }

  async ingestNews(query: string = 'stock market', days: number = 7) {
    const response = await this.client.post('/ingest/news', { query, days });
    return response.data;
  }

  async trainModel(symbols: string[]) {
    const response = await this.client.post('/train', { symbols });
    return response.data;
  }

  async predictVolatility(symbol: string, sentimentScore: number = 0.0) {
    const response = await this.client.post('/predict', {
      symbol,
      sentiment_score: sentimentScore,
    });
    return response.data;
  }

  async analyzeSentiment(text: string) {
    const response = await this.client.post('/sentiment', { text });
    return response.data;
  }

  async queryAgent(question: string) {
    const response = await this.client.post('/agent/query', { question });
    return response.data;
  }

  async getPredictions(symbol: string, limit: number = 10) {
    const response = await this.client.get(`/predictions/${symbol}`, {
      params: { limit },
    });
    return response.data;
  }

  async healthCheck() {
    const response = await this.client.get('/health');
    return response.data;
  }

  // Alternative Data Methods
  async ingestGDELT(query: string, hours: number = 24, maxRecords: number = 250) {
    const response = await this.client.post('/ingest/gdelt', {
      query,
      hours,
      max_records: maxRecords,
    });
    return response.data;
  }

  async getRedditSentiment(ticker?: string, subreddit: string = 'wallstreetbets', limit: number = 50) {
    const response = await this.client.post('/social/reddit', {
      ticker,
      subreddit,
      limit,
    });
    return response.data;
  }

  async getEconomicIndicators() {
    const response = await this.client.get('/economic/indicators');
    return response.data;
  }

  async getFREDSeries(seriesIds: string[], days: number = 365) {
    const response = await this.client.post('/economic/series', {
      series_ids: seriesIds,
      days,
    });
    return response.data;
  }

  async getSP500Tickers() {
    const response = await this.client.get('/tickers/sp500');
    return response.data;
  }

  async getAvailableTickers() {
    const response = await this.client.get('/tickers/available');
    return response.data;
  }

  async ingestSP500Batch(options: {
    batchSize?: number;
    days?: number;
    startIndex?: number;
    endIndex?: number;
  }) {
    const response = await this.client.post('/ingest/sp500-batch', {
      batch_size: options.batchSize || 50,
      days: options.days || 90,
      start_index: options.startIndex || 0,
      end_index: options.endIndex,
    });
    return response.data;
  }

  async getCompanyName(symbol: string) {
    const response = await this.client.get(`/company/${symbol}`);
    return response.data;
  }
}

export const mlService = new MLServiceClient();
export const mlClient = mlService;
