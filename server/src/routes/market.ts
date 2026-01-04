import { Router, Request, Response } from 'express';
import { query } from '../db';
import { mlClient } from '../mlClient';

const router = Router();

router.get('/symbols', async (req: Request, res: Response) => {
  try {
    const symbols = await query(
      'SELECT DISTINCT symbol FROM market_data ORDER BY symbol'
    );
    res.json(symbols);
  } catch (error: any) {
    console.error('Error fetching symbols:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/symbols/sp500', async (req: Request, res: Response) => {
  try {
    const response = await mlClient.getSP500Tickers();
    res.json(response);
  } catch (error: any) {
    console.error('Error fetching S&P 500 tickers:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/ingest/sp500', async (req: Request, res: Response) => {
  try {
    const { batchSize = 50, days = 90, startIndex = 0, endIndex } = req.body;
    const response = await mlClient.ingestSP500Batch({ batchSize, days, startIndex, endIndex });
    res.json(response);
  } catch (error: any) {
    console.error('Error ingesting S&P 500 data:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/company/:symbol', async (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    const response = await mlClient.getCompanyName(symbol);
    res.json(response);
  } catch (error: any) {
    console.error('Error fetching company name:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/:symbol/latest', async (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    const { limit = 100 } = req.query;

    const data = await query(
      `SELECT * FROM market_data
       WHERE symbol = $1
       ORDER BY timestamp DESC
       LIMIT $2`,
      [symbol, Number(limit)]
    );

    res.json(data);
  } catch (error: any) {
    console.error('Error fetching market data:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/:symbol/range', async (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    const { start, end } = req.query;

    if (!start || !end) {
      return res.status(400).json({ error: 'Start and end dates are required' });
    }

    const data = await query(
      `SELECT * FROM market_data
       WHERE symbol = $1
       AND timestamp BETWEEN $2 AND $3
       ORDER BY timestamp ASC`,
      [symbol, start, end]
    );

    res.json(data);
  } catch (error: any) {
    console.error('Error fetching market data range:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/:symbol/aggregated', async (req: Request, res: Response) => {
  try {
    const { symbol } = req.params;
    const { timeframe = '1D', days = 1 } = req.query;

    let aggregationQuery = '';

    if (timeframe === '1D') {
      // Last 5 trading days of hourly data for intraday view (better zoom capability)
      aggregationQuery = `
        SELECT 
          timestamp,
          open,
          high,
          low,
          close,
          volume,
          rsi,
          macd,
          volatility,
          ma_20,
          ma_50
        FROM market_data
        WHERE symbol = $1
        AND timestamp >= (SELECT MAX(timestamp) FROM market_data WHERE symbol = $1) - INTERVAL '5 days'
        ORDER BY timestamp ASC
      `;
    } else if (timeframe === '1W') {
      // Last 7 days of hourly data (not daily aggregation) for better granularity
      aggregationQuery = `
        SELECT 
          timestamp,
          open,
          high,
          low,
          close,
          volume,
          rsi,
          macd,
          volatility,
          ma_20,
          ma_50
        FROM market_data
        WHERE symbol = $1
        AND timestamp >= (SELECT MAX(timestamp) FROM market_data WHERE symbol = $1) - INTERVAL '7 days'
        ORDER BY timestamp ASC
      `;
    } else if (timeframe === '2W') {
      // Last 14 days of 4-hourly aggregated data (reduces candles but keeps detail)
      aggregationQuery = `
        SELECT 
          date_trunc('hour', timestamp) + 
            (EXTRACT(hour FROM timestamp)::int / 4 * 4) * interval '1 hour' as timestamp,
          (array_agg(open ORDER BY timestamp))[1] as open,
          MAX(high) as high,
          MIN(low) as low,
          (array_agg(close ORDER BY timestamp DESC))[1] as close,
          SUM(volume)::bigint as volume,
          AVG(rsi) as rsi,
          AVG(macd) as macd,
          AVG(volatility) as volatility,
          AVG(ma_20) as ma_20,
          AVG(ma_50) as ma_50
        FROM market_data
        WHERE symbol = $1
        AND timestamp >= (SELECT MAX(timestamp) FROM market_data WHERE symbol = $1) - INTERVAL '14 days'
        GROUP BY date_trunc('hour', timestamp) + 
                 (EXTRACT(hour FROM timestamp)::int / 4 * 4) * interval '1 hour'
        ORDER BY timestamp ASC
      `;
    } else {
      // 1M and 3M: Daily aggregated data
      aggregationQuery = `
        SELECT 
          DATE(timestamp) as date,
          (array_agg(open ORDER BY timestamp))[1] as open,
          MAX(high) as high,
          MIN(low) as low,
          (array_agg(close ORDER BY timestamp DESC))[1] as close,
          SUM(volume)::bigint as volume,
          AVG(rsi) as rsi,
          AVG(macd) as macd,
          AVG(volatility) as volatility,
          AVG(ma_20) as ma_20,
          AVG(ma_50) as ma_50
        FROM market_data
        WHERE symbol = $1
        AND timestamp >= (SELECT MAX(timestamp) FROM market_data WHERE symbol = $1) - INTERVAL '${Number(days)} days'
        GROUP BY DATE(timestamp)
        ORDER BY date ASC
      `;
    }

    const data = await query(aggregationQuery, [symbol]);

    // Transform daily data to match expected format
    const transformedData = data.map((row: any) => {
      if (timeframe === '1D' || timeframe === '1W' || timeframe === '2W') {
        return row;
      } else {
        return {
          ...row,
          timestamp: new Date(row.date).toISOString(),
        };
      }
    });

    res.json(transformedData);
  } catch (error: any) {
    console.error('Error fetching aggregated market data:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
