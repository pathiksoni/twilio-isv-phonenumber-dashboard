import { Router, Request, Response } from 'express';
import { getDatabaseService } from '../services/database';
import type { HealthCheckResponse } from '../../shared/types';

const router = Router();

/**
 * GET /api/health
 * Health check endpoint
 */
router.get('/', (_req: Request, res: Response) => {
  const dbService = getDatabaseService();
  const isHealthy = dbService.checkHealth();

  const response: HealthCheckResponse = {
    status: isHealthy ? 'ok' : 'error',
    timestamp: new Date().toISOString(),
    database: isHealthy ? 'connected' : 'disconnected',
    version: '3.0.0',
  };

  const statusCode = isHealthy ? 200 : 503;
  res.status(statusCode).json(response);
});

export default router;
