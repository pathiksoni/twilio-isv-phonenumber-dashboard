import { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../../../src/server/middleware/auth';
import { SessionService } from '../../../src/server/services/session';
import { AppError } from '../../../src/server/middleware/errorHandler';
import { HTTP_STATUS } from '../../../src/shared/constants';

// Mock the session service
jest.mock('../../../src/server/services/session');

describe('Auth Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let nextFunction: NextFunction;
  let mockSessionService: jest.Mocked<SessionService>;

  beforeEach(() => {
    mockRequest = {
      headers: {},
    };
    mockResponse = {};
    nextFunction = jest.fn();

    // Reset mock
    mockSessionService = new SessionService() as jest.Mocked<SessionService>;
  });

  describe('requireAuth', () => {
    it('should throw error when Authorization header is missing', () => {
      expect(() => {
        requireAuth(
          mockRequest as Request,
          mockResponse as Response,
          nextFunction
        );
      }).toThrow(AppError);

      expect(() => {
        requireAuth(
          mockRequest as Request,
          mockResponse as Response,
          nextFunction
        );
      }).toThrow('Missing or invalid authorization header');
    });

    it('should throw error when Authorization header does not start with Bearer', () => {
      mockRequest.headers = {
        authorization: 'Basic invalid-token',
      };

      expect(() => {
        requireAuth(
          mockRequest as Request,
          mockResponse as Response,
          nextFunction
        );
      }).toThrow(AppError);

      expect(() => {
        requireAuth(
          mockRequest as Request,
          mockResponse as Response,
          nextFunction
        );
      }).toThrow('Missing or invalid authorization header');
    });

    it('should throw error when session token is invalid', () => {
      mockRequest.headers = {
        authorization: 'Bearer invalid-token',
      };

      // Mock getCredentials to return null
      mockSessionService.getCredentials = jest.fn().returnValue(null);

      expect(() => {
        requireAuth(
          mockRequest as Request,
          mockResponse as Response,
          nextFunction
        );
      }).toThrow(AppError);
    });

    it('should attach credentials to request and call next() for valid token', () => {
      const validToken = 'a'.repeat(64);
      mockRequest.headers = {
        authorization: `Bearer ${validToken}`,
      };

      const mockCredentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token',
      };

      // Mock getCredentials to return valid credentials
      mockSessionService.getCredentials = jest.fn().returnValue(mockCredentials);

      requireAuth(
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect((mockRequest as any).credentials).toEqual(mockCredentials);
      expect((mockRequest as any).sessionToken).toBe(validToken);
      expect(nextFunction).toHaveBeenCalled();
    });

    it('should extract token correctly from Authorization header', () => {
      const validToken = 'b'.repeat(64);
      mockRequest.headers = {
        authorization: `Bearer ${validToken}`,
      };

      const mockCredentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token',
      };

      mockSessionService.getCredentials = jest.fn().returnValue(mockCredentials);

      requireAuth(
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(mockSessionService.getCredentials).toHaveBeenCalledWith(validToken);
    });

    it('should throw AppError with correct status code', () => {
      mockRequest.headers = {};

      try {
        requireAuth(
          mockRequest as Request,
          mockResponse as Response,
          nextFunction
        );
      } catch (error) {
        expect(error).toBeInstanceOf(AppError);
        expect((error as AppError).statusCode).toBe(HTTP_STATUS.UNAUTHORIZED);
      }
    });

    it('should handle expired session token', () => {
      mockRequest.headers = {
        authorization: 'Bearer expired-token-abc123',
      };

      // Mock expired session
      mockSessionService.getCredentials = jest.fn().returnValue(null);

      expect(() => {
        requireAuth(
          mockRequest as Request,
          mockResponse as Response,
          nextFunction
        );
      }).toThrow('Invalid or expired session token');
    });
  });
});
