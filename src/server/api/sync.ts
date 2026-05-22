import { Router, Request, Response, NextFunction } from 'express';
import { getSyncService } from '../services/sync';
import { getDatabaseService } from '../services/database';
import { getSessionService } from '../services/session';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS, ERROR_CODES, SSE_EVENT_TYPES } from '../../shared/constants';
import type { ApiResponse, SyncMetadata, SyncProgress } from '../../shared/types';
import { z } from 'zod';

const router = Router();
const syncService = getSyncService();
const dbService = getDatabaseService();

// Validation schemas
const startSyncSchema = z.object({
  type: z.enum(['shallow', 'deep', 'delta']),
  force: z.boolean().optional().default(false),
});

/**
 * POST /api/sync/start
 * Start a new sync operation
 */
router.post('/start', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Validate request body
    const result = startSyncSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError(
        result.error.errors[0].message,
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    const { type, force } = result.data;

    // Check if sync is already running
    if (syncService.isSyncRunning() && !force) {
      throw new AppError(
        'Sync is already running',
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.SYNC_IN_PROGRESS
      );
    }

    // Start sync with credentials from session
    const syncId = await syncService.startSync(type, req.credentials);

    const response: ApiResponse<{ syncId: number; type: string }> = {
      success: true,
      data: {
        syncId,
        type,
      },
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/sync/stop
 * Stop current sync gracefully
 */
router.post('/stop', requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    if (!syncService.isSyncRunning()) {
      throw new AppError(
        'No sync is currently running',
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    await syncService.stopSync();

    const response: ApiResponse<{ message: string }> = {
      success: true,
      data: {
        message: 'Sync stopped successfully',
      },
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/sync/status
 * Server-Sent Events stream for real-time sync progress
 * Note: EventSource doesn't support custom headers, so auth via query param
 */
router.get('/status', (req: Request, res: Response) => {
  // Validate token from query parameter (EventSource limitation)
  const token = req.query.token as string;

  if (!token) {
    res.status(401).json({ error: 'Missing authentication token' });
    return;
  }

  const sessionService = getSessionService();
  const credentials = sessionService.getCredentials(token);

  if (!credentials) {
    res.status(401).json({ error: 'Invalid or expired token' });
    return;
  }

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable buffering in nginx

  // Send initial connection message
  sendSSE(res, SSE_EVENT_TYPES.HEARTBEAT, { message: 'Connected to sync status stream' });

  // Send current sync status if running
  const currentSyncId = syncService.getCurrentSyncId();
  if (currentSyncId) {
    const metadata = dbService.getLatestSync();
    if (metadata) {
      sendSSE(res, 'sync-info', {
        syncId: currentSyncId,
        type: metadata.syncType,
        status: metadata.status,
      });
    }
  }

  // Listen for progress events
  const progressListener = (progress: SyncProgress) => {
    sendSSE(res, progress.type, progress.data);
  };

  syncService.on('progress', progressListener);
  syncService.on('complete', progressListener);
  syncService.on('error', progressListener);

  // Heartbeat every 30 seconds to keep connection alive
  const heartbeatInterval = setInterval(() => {
    sendSSE(res, SSE_EVENT_TYPES.HEARTBEAT, { timestamp: new Date().toISOString() });
  }, 30000);

  // Clean up on client disconnect
  req.on('close', () => {
    clearInterval(heartbeatInterval);
    syncService.off('progress', progressListener);
    syncService.off('complete', progressListener);
    syncService.off('error', progressListener);
    res.end();
  });
});

/**
 * GET /api/sync/history
 * Get sync history
 */
router.get('/history', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { limit = '10' } = req.query;
    const limitNum = parseInt(limit as string, 10);

    // Get sync history from database
    const history = dbService
      .getDb()
      .prepare(
        `
      SELECT
        id,
        sync_type as syncType,
        started_at as startedAt,
        completed_at as completedAt,
        status,
        total_subaccounts as totalSubaccounts,
        processed_subaccounts as processedSubaccounts,
        total_numbers as totalNumbers,
        processed_numbers as processedNumbers,
        errors
      FROM sync_metadata
      ORDER BY id DESC
      LIMIT ?
    `
      )
      .all(limitNum) as SyncMetadata[];

    const response: ApiResponse<SyncMetadata[]> = {
      success: true,
      data: history,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/sync/current
 * Get current sync status (non-streaming)
 */
router.get('/current', requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const isRunning = syncService.isSyncRunning();
    const currentSyncId = syncService.getCurrentSyncId();

    console.log(`[Sync Status] isRunning: ${isRunning}, currentSyncId: ${currentSyncId}`);

    let metadata: SyncMetadata | undefined;
    if (currentSyncId) {
      metadata = dbService.getLatestSync();
      console.log('[Sync Status] metadata:', metadata);
    }

    const response: ApiResponse<{
      isRunning: boolean;
      syncId: number | null;
      metadata?: SyncMetadata;
    }> = {
      success: true,
      data: {
        isRunning,
        syncId: currentSyncId,
        metadata,
      },
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * Helper: Send SSE message
 */
function sendSSE(res: Response, event: string, data: any): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

export default router;
