import request from 'supertest';
import express, { Express } from 'express';
import aggregatesRouter from '../../../src/server/api/aggregates';
import { DatabaseService } from '../../../src/server/services/database';
import { requireAuth } from '../../../src/server/middleware/auth';

// Mock dependencies
jest.mock('../../../src/server/services/database');
jest.mock('../../../src/server/middleware/auth');

describe('Aggregates API', () => {
  let app: Express;
  let mockDbService: jest.Mocked<DatabaseService>;

  beforeAll(() => {
    app = express();
    app.use(express.json());

    // Mock auth middleware to always pass
    (requireAuth as jest.Mock).mockImplementation((req, res, next) => {
      req.credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-token',
      };
      next();
    });

    app.use('/api/aggregates', aggregatesRouter);

    // Error handler
    app.use((err: any, req: any, res: any, next: any) => {
      res.status(err.statusCode || 500).json({
        success: false,
        error: {
          message: err.message,
          code: err.code || 'INTERNAL_ERROR',
          status: err.statusCode || 500,
        },
      });
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockDbService = new DatabaseService() as jest.Mocked<DatabaseService>;
  });

  describe('GET /api/aggregates', () => {
    it('should return aggregate statistics', async () => {
      const mockStats = {
        totalSubaccounts: 10,
        totalNumbers: 100,
        ghostAccounts: 2,
        activeNumbers: 90,
        inactiveNumbers: 10,
        lastSyncAt: '2026-04-12T00:00:00.000Z',
        byStatus: {
          active: 90,
          inactive: 10,
        },
        byType: {
          local: 60,
          tollfree: 40,
        },
        bySmsCapable: {
          yes: 95,
          no: 5,
        },
        byVoiceCapable: {
          yes: 100,
          no: 0,
        },
        byMmsCapable: {
          yes: 80,
          no: 20,
        },
      };

      mockDbService.getDetailedAggregateStats = jest.fn().returnValue(mockStats);

      const response = await request(app)
        .get('/api/aggregates')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockStats);
    });

    it('should require authentication', async () => {
      // Temporarily make auth fail
      (requireAuth as jest.Mock).mockImplementationOnce((req, res, next) => {
        res.status(401).json({
          success: false,
          error: { message: 'Unauthorized', code: 'UNAUTHORIZED', status: 401 },
        });
      });

      const response = await request(app)
        .get('/api/aggregates');

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/aggregates/top', () => {
    it('should return top subaccounts with default limit', async () => {
      const mockTopSubaccounts = [
        { sid: 'AC1', friendlyName: 'Sub 1', numberCount: 100 },
        { sid: 'AC2', friendlyName: 'Sub 2', numberCount: 50 },
      ];

      mockDbService.getTopSubaccounts = jest.fn().returnValue(mockTopSubaccounts);

      const response = await request(app)
        .get('/api/aggregates/top')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockTopSubaccounts);
      expect(mockDbService.getTopSubaccounts).toHaveBeenCalledWith(10);
    });

    it('should return top subaccounts with custom limit', async () => {
      const mockTopSubaccounts = [
        { sid: 'AC1', friendlyName: 'Sub 1', numberCount: 100 },
      ];

      mockDbService.getTopSubaccounts = jest.fn().returnValue(mockTopSubaccounts);

      const response = await request(app)
        .get('/api/aggregates/top?limit=1')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual(mockTopSubaccounts);
      expect(mockDbService.getTopSubaccounts).toHaveBeenCalledWith(1);
    });

    it('should handle invalid limit parameter', async () => {
      const mockTopSubaccounts = [];
      mockDbService.getTopSubaccounts = jest.fn().returnValue(mockTopSubaccounts);

      const response = await request(app)
        .get('/api/aggregates/top?limit=invalid')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(200);
      // Should default to NaN which becomes 10 or handle gracefully
      expect(mockDbService.getTopSubaccounts).toHaveBeenCalled();
    });
  });
});
