import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getCricketNews } from '../services/news.js';

export const newsRouter = Router();

newsRouter.get('/', asyncHandler(async (req, res) => {
  const refresh = req.query.refresh === '1';
  try {
    const result = await getCricketNews({ refresh });
    return res.json(result);
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    throw err;
  }
}));
