import { Router, Request, Response, NextFunction } from 'express';
import { getDatabaseService } from '../services/database';
import { requireAuth } from '../middleware/auth';
import type { ApiResponse, TopSubaccount } from '../../shared/types';

const router = Router();
const dbService = getDatabaseService();

/**
 * GET /api/aggregates
 * Get aggregate statistics
 */
router.get('/', requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const stats = dbService.getDetailedAggregateStats();

    const response: ApiResponse<any> = {
      success: true,
      data: stats,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/aggregates/top
 * Get top subaccounts by phone number count
 */
router.get('/top', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { limit = '10' } = req.query;
    const topSubaccounts = dbService.getTopSubaccounts(parseInt(limit as string, 10));

    const response: ApiResponse<TopSubaccount[]> = {
      success: true,
      data: topSubaccounts,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

export default router;
