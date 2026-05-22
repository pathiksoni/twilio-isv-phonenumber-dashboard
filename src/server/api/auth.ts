import { Router, Request, Response, NextFunction } from 'express';
import { getTwilioClient } from '../services/twilio-client';
import { getSessionService } from '../services/session';
import { getEncryptionService } from '../services/encryption';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS, ERROR_CODES } from '../../shared/constants';
import type { ApiResponse, TwilioCredentials } from '../../shared/types';
import { z } from 'zod';

const router = Router();

// Validation schemas
const credentialsSchema = z.object({
  accountSid: z.string().regex(/^AC[a-f0-9]{32}$/i, 'Invalid Account SID format'),
  authToken: z.string().length(32, 'Auth Token must be 32 characters'),
  storageMode: z.enum(['session', 'encrypted']).optional().default('session'),
});

/**
 * POST /api/auth/login
 * Login with Twilio credentials and get session token
 */
router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Validate request body
    const result = credentialsSchema.safeParse(req.body);
    if (!result.success) {
      throw new AppError(
        result.error.errors[0].message,
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR
      );
    }

    const credentials: TwilioCredentials = {
      accountSid: result.data.accountSid,
      authToken: result.data.authToken,
    };
    const storageMode = result.data.storageMode;

    // Verify credentials with Twilio
    const twilioClient = getTwilioClient();
    const isValid = await twilioClient.verifyCredentials(credentials);

    if (!isValid) {
      throw new AppError(
        'Invalid Twilio credentials',
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.AUTHENTICATION_ERROR
      );
    }

    // Get account info
    await twilioClient.initialize(credentials);
    const accountInfo = await twilioClient.getAccountInfo();

    // Save credentials based on storage mode
    if (storageMode === 'encrypted') {
      const encryptionService = getEncryptionService();
      encryptionService.saveCredentials(credentials, 'encrypted');
    }

    // Create session
    const sessionService = getSessionService();
    const token = sessionService.createSession(credentials);

    const response: ApiResponse<any> = {
      success: true,
      data: {
        token,
        account: accountInfo,
        storageMode,
        expiresIn: 86400, // 24 hours in seconds
      },
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/logout
 * Logout and invalidate session token
 */
router.post('/logout', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const sessionService = getSessionService();

    if (req.sessionToken) {
      sessionService.deleteSession(req.sessionToken);
    }

    const response: ApiResponse<{ message: string }> = {
      success: true,
      data: {
        message: 'Logged out successfully',
      },
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/auth/verify
 * Verify current session is valid
 */
router.get('/verify', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    // If we reach here, auth middleware already validated the session
    const twilioClient = getTwilioClient();
    await twilioClient.initialize(req.credentials);
    const accountInfo = await twilioClient.getAccountInfo();

    // Check storage mode
    const encryptionService = getEncryptionService();
    const hasEncryptedCredentials = encryptionService.hasCredentials();

    const response: ApiResponse<any> = {
      success: true,
      data: {
        account: accountInfo,
        valid: true,
        storageMode: hasEncryptedCredentials ? 'encrypted' : 'session',
      },
    };

    res.json(response);
  } catch (error) {
    next(error);
  }
});

export default router;
