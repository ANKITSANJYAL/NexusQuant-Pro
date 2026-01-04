import { Router, Request, Response } from 'express';
import { mlService } from '../mlClient';

const router = Router();

// GDELT news ingestion
router.post('/gdelt', async (req: Request, res: Response) => {
  try {
    const { query, hours = 24, max_records = 250 } = req.body;

    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    const result = await mlService.ingestGDELT(query, hours, max_records);
    res.json(result);
  } catch (error: any) {
    console.error('Error ingesting GDELT data:', error);
    res.status(500).json({ error: error.message });
  }
});

// Reddit sentiment
router.post('/reddit', async (req: Request, res: Response) => {
  try {
    const { ticker, subreddit = 'wallstreetbets', limit = 50 } = req.body;

    const result = await mlService.getRedditSentiment(ticker, subreddit, limit);
    res.json(result);
  } catch (error: any) {
    console.error('Error fetching Reddit data:', error);
    res.status(500).json({ error: error.message });
  }
});

// Economic indicators
router.get('/indicators', async (req: Request, res: Response) => {
  try {
    const result = await mlService.getEconomicIndicators();
    res.json(result);
  } catch (error: any) {
    console.error('Error fetching economic indicators:', error);
    res.status(500).json({ error: error.message });
  }
});

// FRED data series
router.post('/fred', async (req: Request, res: Response) => {
  try {
    const { series_ids, days = 365 } = req.body;

    if (!series_ids || !Array.isArray(series_ids)) {
      return res.status(400).json({ error: 'series_ids array is required' });
    }

    const result = await mlService.getFREDSeries(series_ids, days);
    res.json(result);
  } catch (error: any) {
    console.error('Error fetching FRED data:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
