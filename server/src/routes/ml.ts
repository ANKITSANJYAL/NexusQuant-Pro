import { Router, Request, Response } from 'express';
import { mlService } from '../mlClient';

const router = Router();

router.post('/ingest/market-data', async (req: Request, res: Response) => {
  try {
    const { symbols, days = 90 } = req.body;

    if (!symbols || !Array.isArray(symbols)) {
      return res.status(400).json({ error: 'Symbols array is required' });
    }

    const result = await mlService.ingestMarketData(symbols, days);
    res.json(result);
  } catch (error: any) {
    console.error('Error ingesting market data:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/ingest/news', async (req: Request, res: Response) => {
  try {
    const { query = 'stock market', days = 7 } = req.body;
    const result = await mlService.ingestNews(query, days);
    res.json(result);
  } catch (error: any) {
    console.error('Error ingesting news:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/train', async (req: Request, res: Response) => {
  try {
    const { symbols } = req.body;

    if (!symbols || !Array.isArray(symbols)) {
      return res.status(400).json({ error: 'Symbols array is required' });
    }

    const result = await mlService.trainModel(symbols);
    res.json(result);
  } catch (error: any) {
    console.error('Error training model:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/predict', async (req: Request, res: Response) => {
  try {
    const { symbol, sentiment_score = 0.0 } = req.body;

    if (!symbol) {
      return res.status(400).json({ error: 'Symbol is required' });
    }

    const result = await mlService.predictVolatility(symbol, sentiment_score);
    res.json(result);
  } catch (error: any) {
    console.error('Error predicting volatility:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/sentiment', async (req: Request, res: Response) => {
  try {
    const { text } = req.body;

    if (!text) {
      return res.status(400).json({ error: 'Text is required' });
    }

    const result = await mlService.analyzeSentiment(text);
    res.json(result);
  } catch (error: any) {
    console.error('Error analyzing sentiment:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/predictions/:symbol', async (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    const { limit = 10 } = req.query;

    const result = await mlService.getPredictions(symbol, Number(limit));
    res.json(result);
  } catch (error: any) {
    console.error('Error fetching predictions:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
