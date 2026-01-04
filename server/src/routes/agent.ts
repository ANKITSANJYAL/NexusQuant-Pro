import { Router, Request, Response } from 'express';
import { mlService } from '../mlClient';

const router = Router();

router.post('/query', async (req: Request, res: Response) => {
  try {
    const { question } = req.body;

    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    const result = await mlService.queryAgent(question);
    res.json(result);
  } catch (error: any) {
    console.error('Error querying agent:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
