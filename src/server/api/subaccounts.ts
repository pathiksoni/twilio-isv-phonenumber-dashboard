import { Router, Request, Response, NextFunction } from 'express';
import { getDatabaseService } from '../services/database';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS, ERROR_CODES } from '../../shared/constants';
import type { ApiResponse, Subaccount } from '../../shared/types';
import { subaccountsToCSV, generateCSVFilename } from '../utils/csv';

const router = Router();
const dbService = getDatabaseService();

/**
 * GET /api/subaccounts
 * Get all subaccounts
 */
router.get('/', requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const subaccounts = dbService.getAllSubaccounts();

    const response: ApiResponse<Subaccount[]> = {
      success: true,
      data: subaccounts,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/subaccounts/ghosts
 * Get ghost subaccounts (with 0 phone numbers)
 */
router.get('/ghosts', requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const ghosts = dbService.getGhostSubaccounts();

    const response: ApiResponse<Subaccount[]> = {
      success: true,
      data: ghosts,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/subaccounts/export/csv
 * Export all subaccounts to CSV
 */
router.get('/export/csv', requireAuth, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const subaccounts = dbService.getAllSubaccounts();

    // Sort by number count descending (most numbers first)
    const sorted = [...subaccounts].sort((a, b) => b.numberCount - a.numberCount);

    // Convert to CSV
    const csv = subaccountsToCSV(sorted);

    // Set headers for file download
    const filename = generateCSVFilename('twilio-subaccounts');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    res.send(csv);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/subaccounts/:sid
 * Get single subaccount by SID
 */
router.get('/:sid', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { sid } = req.params;

    const subaccount = dbService.getSubaccount(sid);

    if (!subaccount) {
      throw new AppError('Subaccount not found', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }

    const response: ApiResponse<Subaccount> = {
      success: true,
      data: subaccount,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/subaccounts/:sid/numbers
 * Get all phone numbers for a subaccount
 */
router.get('/:sid/numbers', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { sid } = req.params;

    // Check if subaccount exists
    const subaccount = dbService.getSubaccount(sid);
    if (!subaccount) {
      throw new AppError('Subaccount not found', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }

    const phoneNumbers = dbService.getPhoneNumbersBySubaccount(sid);

    const response: ApiResponse<typeof phoneNumbers> = {
      success: true,
      data: phoneNumbers,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

export default router;
