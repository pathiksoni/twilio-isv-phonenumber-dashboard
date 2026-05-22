import { Router, Request, Response, NextFunction } from 'express';
import { getCronScheduler } from '../services/cron-scheduler';
import { requireAuth } from '../middleware/auth';
import { AppError, HTTP_STATUS, ERROR_CODES } from '../middleware/errorHandler';
import type { ApiResponse } from '../../shared/types';
import type { SyncMode } from '../services/sync';

const router = Router();

/**
 * GET /api/cron/schedules
 * Get all scheduled syncs
 */
router.get('/schedules', requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const cronScheduler = getCronScheduler();
    const schedules = cronScheduler.getScheduledSyncs();

    const response: ApiResponse<any> = {
      success: true,
      data: schedules,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/cron/schedules/:id
 * Get a specific scheduled sync
 */
router.get('/schedules/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const cronScheduler = getCronScheduler();
    const schedule = cronScheduler.getScheduledSync(id);

    if (!schedule) {
      throw new AppError(
        `Scheduled sync not found: ${id}`,
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODES.NOT_FOUND
      );
    }

    const response: ApiResponse<any> = {
      success: true,
      data: schedule,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/cron/schedules
 * Create a new scheduled sync
 */
router.post('/schedules', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id, name, schedule, mode, enabled } = req.body;

    // Validation
    if (!id || !name || !schedule || !mode) {
      throw new AppError(
        'Missing required fields: id, name, schedule, mode',
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    if (!['shallow', 'deep', 'delta'].includes(mode)) {
      throw new AppError(
        'Invalid sync mode. Must be: shallow, deep, or delta',
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    const cronScheduler = getCronScheduler();

    // Check if ID already exists
    if (cronScheduler.getScheduledSync(id)) {
      throw new AppError(
        `Scheduled sync with ID '${id}' already exists`,
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.ALREADY_EXISTS
      );
    }

    cronScheduler.addScheduledSync(
      id,
      name,
      schedule,
      mode as SyncMode,
      enabled !== false // Default to true
    );

    const createdSchedule = cronScheduler.getScheduledSync(id);

    const response: ApiResponse<any> = {
      success: true,
      data: createdSchedule,
    };

    res.status(HTTP_STATUS.CREATED).json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/cron/schedules/:id
 * Update a scheduled sync
 */
router.put('/schedules/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name, schedule, mode, enabled } = req.body;

    const cronScheduler = getCronScheduler();

    // Check if schedule exists
    const existingSchedule = cronScheduler.getScheduledSync(id);
    if (!existingSchedule) {
      throw new AppError(
        `Scheduled sync not found: ${id}`,
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODES.NOT_FOUND
      );
    }

    // Validation
    if (mode && !['shallow', 'deep', 'delta'].includes(mode)) {
      throw new AppError(
        'Invalid sync mode. Must be: shallow, deep, or delta',
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    // Update by recreating the schedule
    cronScheduler.addScheduledSync(
      id,
      name || existingSchedule.name,
      schedule || existingSchedule.schedule,
      (mode as SyncMode) || existingSchedule.mode,
      enabled !== undefined ? enabled : existingSchedule.enabled
    );

    const updatedSchedule = cronScheduler.getScheduledSync(id);

    const response: ApiResponse<any> = {
      success: true,
      data: updatedSchedule,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/cron/schedules/:id
 * Delete a scheduled sync
 */
router.delete('/schedules/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const cronScheduler = getCronScheduler();

    const removed = cronScheduler.removeScheduledSync(id);

    if (!removed) {
      throw new AppError(
        `Scheduled sync not found: ${id}`,
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODES.NOT_FOUND
      );
    }

    const response: ApiResponse<any> = {
      success: true,
      data: { message: `Scheduled sync '${id}' removed successfully` },
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/cron/schedules/:id/enable
 * Enable a scheduled sync
 */
router.post('/schedules/:id/enable', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const cronScheduler = getCronScheduler();

    const enabled = cronScheduler.enableScheduledSync(id);

    if (!enabled) {
      throw new AppError(
        `Scheduled sync not found: ${id}`,
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODES.NOT_FOUND
      );
    }

    const schedule = cronScheduler.getScheduledSync(id);

    const response: ApiResponse<any> = {
      success: true,
      data: schedule,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/cron/schedules/:id/disable
 * Disable a scheduled sync
 */
router.post('/schedules/:id/disable', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const cronScheduler = getCronScheduler();

    const disabled = cronScheduler.disableScheduledSync(id);

    if (!disabled) {
      throw new AppError(
        `Scheduled sync not found: ${id}`,
        HTTP_STATUS.NOT_FOUND,
        ERROR_CODES.NOT_FOUND
      );
    }

    const schedule = cronScheduler.getScheduledSync(id);

    const response: ApiResponse<any> = {
      success: true,
      data: schedule,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

export default router;
