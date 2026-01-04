import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import { config } from './config';
import { pool } from './db';
import { connectMongo, closeMongo } from './mongodb';
import mlRoutes from './routes/ml';
import agentRoutes from './routes/agent';
import marketRoutes from './routes/market';
import alternativeRoutes from './routes/alternative';

const app: Express = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'healthy', service: 'server' });
});

app.use('/api/ml', mlRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/market', marketRoutes);
app.use('/api/alternative', alternativeRoutes);

app.use((err: Error, req: Request, res: Response, next: any) => {
  console.error('Error:', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

async function startServer() {
  try {
    await connectMongo();

    await pool.query('SELECT NOW()');
    console.log('Connected to PostgreSQL');

    app.listen(config.port, () => {
      console.log(`Server running on port ${config.port}`);
      console.log(`Environment: ${config.nodeEnv}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await closeMongo();
  await pool.end();
  process.exit(0);
});

startServer();
