import { Router, Request, Response, NextFunction } from 'express';
import { getSearchService } from '../services/search';
import { getDatabaseService } from '../services/database';
import { getTwilioClient } from '../services/twilio-client';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS, ERROR_CODES } from '../../shared/constants';
import type { SearchParams, SearchType, ApiResponse, PhoneNumber } from '../../shared/types';
import { phoneNumbersToCSV, generateCSVFilename } from '../utils/csv';
import { validatePhoneNumberUpdate } from '../../shared/utils/validation';

const router = Router();
const searchService = getSearchService();
const dbService = getDatabaseService();

/**
 * GET /api/numbers
 * Search phone numbers with FTS5 OR list all numbers
 */
router.get('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      q,
      searchType = 'all',
      status,
      capabilities,
      subaccount,
      limit = '50',
      offset = '0',
    } = req.query;

    // If no search query, list all numbers
    if (!q || typeof q !== 'string') {
      const limitNum = parseInt(limit as string, 10);
      const offsetNum = parseInt(offset as string, 10);

      // Build query for listing all
      let sql = `
        SELECT
          pn.sid,
          pn.phone_number as phoneNumber,
          pn.phone_number_normalized as phoneNumberNormalized,
          pn.friendly_name as friendlyName,
          sa.friendly_name as subaccountName,
          sa.sid as subaccountSid,
          pn.status,
          pn.capabilities,
          pn.beta,
          pn.created_at as createdAt,
          pn.updated_at as updatedAt
        FROM phone_numbers pn
        JOIN subaccounts sa ON pn.subaccount_sid = sa.sid
        WHERE 1=1
      `;

      const queryParams: any[] = [];

      // Add filters
      if (status) {
        sql += ` AND pn.status = ?`;
        queryParams.push(status);
      }

      if (capabilities) {
        sql += ` AND pn.capabilities LIKE ?`;
        queryParams.push(`%"${capabilities}":true%`);
      }

      if (subaccount) {
        sql += ` AND pn.subaccount_sid = ?`;
        queryParams.push(subaccount);
      }

      sql += ` ORDER BY pn.phone_number LIMIT ? OFFSET ?`;
      queryParams.push(limitNum, offsetNum);

      // Execute query
      const results = dbService.getDb().prepare(sql).all(...queryParams) as any[];

      // Get total count
      const countSql = sql.replace(/SELECT .+ FROM/, 'SELECT COUNT(*) as count FROM')
                           .replace(/ORDER BY .+ LIMIT .+ OFFSET .+/, '');
      const countParams = queryParams.slice(0, -2);
      const countResult = dbService.getDb().prepare(countSql).get(...countParams) as { count: number } | undefined;
      const total = countResult?.count || 0;

      // Parse capabilities
      const data = results.map((r: any) => ({
        ...r,
        capabilities: JSON.parse(r.capabilities),
        beta: Boolean(r.beta),
      }));

      const response: ApiResponse<any> = {
        success: true,
        data: {
          data,
          pagination: {
            total,
            limit: limitNum,
            offset: offsetNum,
            hasMore: offsetNum + limitNum < total,
          },
        },
      };

      res.json(response);
      return;
    }

    // Validate search type
    const validSearchTypes: SearchType[] = ['all', 'phone', 'phone_name', 'subaccount_name'];
    if (searchType && !validSearchTypes.includes(searchType as SearchType)) {
      throw new AppError(
        `Invalid searchType. Must be one of: ${validSearchTypes.join(', ')}`,
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    // Build search params
    const searchParams: SearchParams = {
      query: q,
      searchType: searchType as SearchType,
      status: status as 'active' | 'inactive' | undefined,
      capabilities: capabilities as 'voice' | 'sms' | 'mms' | 'fax' | undefined,
      subaccount: subaccount as string | undefined,
      limit: parseInt(limit as string, 10),
      offset: parseInt(offset as string, 10),
    };

    // Execute search
    const result = searchService.search(searchParams);

    const response: ApiResponse<typeof result> = {
      success: true,
      data: result,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/numbers/export/csv
 * Export phone numbers to CSV (with current filters)
 */
router.get('/export/csv', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { q, status, subaccount } = req.query;

    // Build query for all numbers (no pagination for export)
    let sql = `
      SELECT
        pn.sid,
        pn.phone_number as phoneNumber,
        pn.friendly_name as friendlyName,
        pn.status,
        sa.friendly_name as subaccountName,
        sa.sid as subaccountSid,
        pn.capabilities,
        pn.origin,
        pn.beta
      FROM phone_numbers pn
      JOIN subaccounts sa ON pn.subaccount_sid = sa.sid
      WHERE 1=1
    `;

    const queryParams: any[] = [];

    // Apply search filter if provided
    if (q && typeof q === 'string') {
      sql += ` AND (
        pn.phone_number_normalized LIKE ?
        OR pn.friendly_name LIKE ?
        OR sa.friendly_name LIKE ?
      )`;
      const searchTerm = `%${q}%`;
      queryParams.push(searchTerm, searchTerm, searchTerm);
    }

    // Apply status filter
    if (status) {
      sql += ` AND pn.status = ?`;
      queryParams.push(status);
    }

    // Apply subaccount filter
    if (subaccount) {
      sql += ` AND pn.subaccount_sid = ?`;
      queryParams.push(subaccount);
    }

    sql += ` ORDER BY pn.phone_number`;

    // Execute query
    const results = dbService.getDb().prepare(sql).all(...queryParams) as any[];

    // Parse capabilities and format data
    const data = results.map((r: any) => ({
      ...r,
      capabilities: JSON.parse(r.capabilities),
      beta: Boolean(r.beta),
    }));

    // Convert to CSV
    const csv = phoneNumbersToCSV(data);

    // Set headers for file download
    const filename = generateCSVFilename('twilio-phone-numbers');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    res.send(csv);
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/numbers/:sid
 * Update phone number configuration
 */
router.put('/:sid', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { sid } = req.params;
    const updates = req.body;

    // Validation
    const validationErrors = validatePhoneNumberUpdate(updates);
    if (validationErrors.length > 0) {
      throw new AppError(
        validationErrors.join(', '),
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    // Get current phone number
    const phoneNumber = dbService.getPhoneNumber(sid);
    if (!phoneNumber) {
      throw new AppError('Phone number not found', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }

    // Update via Twilio API
    const twilioClient = getTwilioClient();
    await twilioClient.updatePhoneNumber(
      phoneNumber.subaccountSid,
      sid,
      updates
    );

    // Update local database
    dbService.updatePhoneNumber(sid, updates);

    // Fetch updated phone number
    const updated = dbService.getPhoneNumber(sid);

    const response: ApiResponse<PhoneNumber> = {
      success: true,
      data: updated!,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/numbers/bulk/update
 * Bulk update phone numbers
 */
router.post('/bulk/update', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { sids, updates, updateOnlyEmpty } = req.body;

    // Validation
    if (!Array.isArray(sids) || sids.length === 0) {
      throw new AppError('sids must be a non-empty array', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }

    if (sids.length > 100) {
      throw new AppError('Cannot update more than 100 phone numbers at once', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }

    // Validate updates
    const validationErrors = validatePhoneNumberUpdate(updates);
    if (validationErrors.length > 0) {
      throw new AppError(validationErrors.join(', '), HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }

    const twilioClient = getTwilioClient();
    const succeeded: string[] = [];
    const failed: { sid: string; error: string }[] = [];

    // Process each phone number
    for (const sid of sids) {
      try {
        // Get current phone number
        const phoneNumber = dbService.getPhoneNumber(sid);
        if (!phoneNumber) {
          failed.push({ sid, error: 'Phone number not found' });
          continue;
        }

        // Build update object, respecting updateOnlyEmpty flag
        const updatePayload: any = {};

        if (updates.friendlyName !== undefined) {
          if (!updateOnlyEmpty || !phoneNumber.friendlyName) {
            updatePayload.friendlyName = updates.friendlyName;
          }
        }

        if (updates.voiceUrl !== undefined) {
          if (!updateOnlyEmpty || !phoneNumber.voiceUrl) {
            updatePayload.voiceUrl = updates.voiceUrl;
            if (updates.voiceMethod) updatePayload.voiceMethod = updates.voiceMethod;
          }
        }

        if (updates.smsUrl !== undefined) {
          if (!updateOnlyEmpty || !phoneNumber.smsUrl) {
            updatePayload.smsUrl = updates.smsUrl;
            if (updates.smsMethod) updatePayload.smsMethod = updates.smsMethod;
          }
        }

        // Skip if no updates to apply
        if (Object.keys(updatePayload).length === 0) {
          succeeded.push(sid);
          continue;
        }

        // Update via Twilio
        await twilioClient.updatePhoneNumber(
          phoneNumber.subaccountSid,
          sid,
          updatePayload
        );

        // Update local database
        dbService.updatePhoneNumber(sid, updatePayload);

        succeeded.push(sid);
      } catch (error: any) {
        failed.push({
          sid,
          error: error.message || 'Update failed',
        });
      }
    }

    const response: ApiResponse<any> = {
      success: true,
      data: {
        succeeded,
        failed,
      },
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/numbers/:sid
 * Get single phone number by SID
 */
router.get('/:sid', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { sid } = req.params;

    const phoneNumber = dbService.getPhoneNumber(sid);

    if (!phoneNumber) {
      throw new AppError('Phone number not found', HTTP_STATUS.NOT_FOUND, ERROR_CODES.NOT_FOUND);
    }

    const response: ApiResponse<PhoneNumber> = {
      success: true,
      data: phoneNumber,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/numbers/suggestions
 * Get search suggestions for autocomplete
 */
router.get('/suggestions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { q, limit = '10' } = req.query;

    if (!q || typeof q !== 'string') {
      throw new AppError('Query parameter "q" is required', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);
    }

    const suggestions = searchService.getSearchSuggestions(q, parseInt(limit as string, 10));

    const response: ApiResponse<string[]> = {
      success: true,
      data: suggestions,
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

export default router;
