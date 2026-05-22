import { Request, Response, NextFunction } from 'express';
import { getSessionService } from '../services/session';
import { AppError } from './errorHandler';
import { HTTP_STATUS, ERROR_CODES } from '../../shared/constants';
import type { TwilioCredentials } from '../../shared/types';

// Extend Express Request type to include credentials
declare global {
  namespace Express {
    interface Request {
      credentials?: TwilioCredentials;
      sessionToken?: string;
    }
  }
}

/**
 * Authentication middleware
 * Validates session token and attaches credentials to request
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(
        'Missing or invalid authorization header',
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.AUTHENTICATION_ERROR
      );
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Validate session and get credentials
    const sessionService = getSessionService();
    const credentials = sessionService.getCredentials(token);

    if (!credentials) {
      throw new AppError(
        'Invalid or expired session token',
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.AUTHENTICATION_ERROR
      );
    }

    // Attach credentials to request
    req.credentials = credentials;
    req.sessionToken = token;

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Optional authentication middleware
 * Attaches credentials if present, but doesn't require them
 */
export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const sessionService = getSessionService();
      const credentials = sessionService.getCredentials(token);

      if (credentials) {
        req.credentials = credentials;
        req.sessionToken = token;
      }
    }

    next();
  } catch (error) {
    // Swallow errors for optional auth
    next();
  }
}
