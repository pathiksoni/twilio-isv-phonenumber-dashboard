import { Request, Response, NextFunction } from 'express';
import { AppError, errorHandler, notFoundHandler } from '../../../src/server/middleware/errorHandler';
import { HTTP_STATUS, ERROR_CODES } from '../../../src/shared/constants';

describe('Error Handling Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let nextFunction: NextFunction;
  let statusMock: jest.Mock;
  let jsonMock: jest.Mock;

  beforeEach(() => {
    statusMock = jest.fn().returnThis();
    jsonMock = jest.fn();

    mockRequest = {
      method: 'GET',
      path: '/api/test',
    };

    mockResponse = {
      status: statusMock,
      json: jsonMock,
    };

    nextFunction = jest.fn();
  });

  describe('AppError class', () => {
    it('should create error with message, status, and code', () => {
      const error = new AppError('Test error', HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR);

      expect(error.message).toBe('Test error');
      expect(error.statusCode).toBe(HTTP_STATUS.BAD_REQUEST);
      expect(error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(error.isOperational).toBe(true);
    });

    it('should have default status code 500', () => {
      const error = new AppError('Test error');

      expect(error.statusCode).toBe(500);
    });

    it('should have default error code', () => {
      const error = new AppError('Test error');

      expect(error.code).toBeDefined();
    });
  });

  describe('notFoundHandler', () => {
    it('should return 404 error', () => {
      notFoundHandler(
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(nextFunction).toHaveBeenCalled();
      const error = nextFunction.mock.calls[0][0];
      expect(error).toBeInstanceOf(AppError);
      expect(error.statusCode).toBe(HTTP_STATUS.NOT_FOUND);
      expect(error.message).toContain('Route not found');
    });

    it('should include request method and path in error message', () => {
      mockRequest.method = 'POST';
      mockRequest.path = '/api/custom';

      notFoundHandler(
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      const error = nextFunction.mock.calls[0][0] as AppError;
      expect(error.message).toContain('POST');
      expect(error.message).toContain('/api/custom');
    });
  });

  describe('errorHandler', () => {
    it('should handle AppError correctly', () => {
      const appError = new AppError(
        'Validation failed',
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR
      );

      errorHandler(
        appError,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(statusMock).toHaveBeenCalledWith(HTTP_STATUS.BAD_REQUEST);
      expect(jsonMock).toHaveBeenCalledWith({
        success: false,
        error: {
          message: 'Validation failed',
          code: ERROR_CODES.VALIDATION_ERROR,
          status: HTTP_STATUS.BAD_REQUEST,
        },
      });
    });

    it('should handle generic Error with 500 status', () => {
      const genericError = new Error('Something went wrong');

      errorHandler(
        genericError,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        success: false,
        error: {
          message: 'Something went wrong',
          code: ERROR_CODES.INTERNAL_ERROR,
          status: 500,
        },
      });
    });

    it('should handle unknown errors gracefully', () => {
      const unknownError = { weird: 'object' };

      errorHandler(
        unknownError as any,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(statusMock).toHaveBeenCalledWith(500);
      expect(jsonMock).toHaveBeenCalledWith({
        success: false,
        error: {
          message: 'An unknown error occurred',
          code: ERROR_CODES.INTERNAL_ERROR,
          status: 500,
        },
      });
    });

    it('should log errors in development mode', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      const error = new AppError('Test error');
      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(consoleSpy).toHaveBeenCalled();

      consoleSpy.mockRestore();
      process.env.NODE_ENV = originalEnv;
    });

    it('should handle errors without message', () => {
      const errorWithoutMessage: any = {};

      errorHandler(
        errorWithoutMessage,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            message: expect.any(String),
          }),
        })
      );
    });

    it('should use error code if available', () => {
      const errorWithCode = new Error('Error with code');
      (errorWithCode as any).code = ERROR_CODES.NOT_FOUND;

      errorHandler(
        errorWithCode,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: ERROR_CODES.NOT_FOUND,
          }),
        })
      );
    });

    it('should handle 401 Unauthorized errors', () => {
      const authError = new AppError(
        'Unauthorized',
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_CODES.UNAUTHORIZED
      );

      errorHandler(
        authError,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(statusMock).toHaveBeenCalledWith(HTTP_STATUS.UNAUTHORIZED);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ERROR_CODES.UNAUTHORIZED,
          }),
        })
      );
    });

    it('should handle 409 Conflict errors', () => {
      const conflictError = new AppError(
        'Sync already running',
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.SYNC_IN_PROGRESS
      );

      errorHandler(
        conflictError,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(statusMock).toHaveBeenCalledWith(HTTP_STATUS.CONFLICT);
      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            code: ERROR_CODES.SYNC_IN_PROGRESS,
          }),
        })
      );
    });
  });

  describe('Error response structure', () => {
    it('should always include success: false', () => {
      const error = new AppError('Test');

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(jsonMock).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
        })
      );
    });

    it('should include error object with message, code, and status', () => {
      const error = new AppError('Test', 400, ERROR_CODES.VALIDATION_ERROR);

      errorHandler(
        error,
        mockRequest as Request,
        mockResponse as Response,
        nextFunction
      );

      expect(jsonMock).toHaveBeenCalledWith({
        success: false,
        error: {
          message: 'Test',
          code: ERROR_CODES.VALIDATION_ERROR,
          status: 400,
        },
      });
    });
  });
});
