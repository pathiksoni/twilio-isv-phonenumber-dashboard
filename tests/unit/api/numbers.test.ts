import request from 'supertest';
import express, { Express } from 'express';
import numbersRouter from '../../../src/server/api/numbers';
import { DatabaseService } from '../../../src/server/services/database';
import { SearchService } from '../../../src/server/services/search';
import { requireAuth } from '../../../src/server/middleware/auth';

// Mock dependencies
jest.mock('../../../src/server/services/database');
jest.mock('../../../src/server/services/search');
jest.mock('../../../src/server/middleware/auth');

describe('Numbers API', () => {
  let app: Express;
  let mockDbService: jest.Mocked<DatabaseService>;
  let mockSearchService: jest.Mocked<SearchService>;

  beforeAll(() => {
    app = express();
    app.use(express.json());

    // Mock auth middleware
    (requireAuth as jest.Mock).mockImplementation((req, res, next) => {
      req.credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-token',
      };
      next();
    });

    app.use('/api/numbers', numbersRouter);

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
    mockSearchService = new SearchService(mockDbService) as jest.Mocked<SearchService>;
  });

  describe('GET /api/numbers', () => {
    it('should return all numbers when no query provided', async () => {
      const mockResults = {
        data: [
          {
            sid: 'PN1',
            phoneNumber: '+15551234567',
            friendlyName: 'Test Number',
            status: 'active',
            subaccountSid: 'AC1',
            subaccountName: 'Test Sub',
            capabilities: { voice: true, sms: true, mms: false },
          },
        ],
        pagination: {
          total: 1,
          limit: 50,
          offset: 0,
          hasMore: false,
        },
      };

      mockSearchService.searchNumbers = jest.fn().resolvedValue(mockResults);

      const response = await request(app)
        .get('/api/numbers')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockResults);
    });

    it('should search numbers with query parameter', async () => {
      const mockResults = {
        data: [
          {
            sid: 'PN1',
            phoneNumber: '+15551234567',
            friendlyName: 'Support Line',
            status: 'active',
            subaccountSid: 'AC1',
            subaccountName: 'Production',
            capabilities: { voice: true, sms: true, mms: false },
          },
        ],
        pagination: {
          total: 1,
          limit: 50,
          offset: 0,
          hasMore: false,
        },
      };

      mockSearchService.searchNumbers = jest.fn().resolvedValue(mockResults);

      const response = await request(app)
        .get('/api/numbers?q=support')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual(mockResults);
      expect(mockSearchService.searchNumbers).toHaveBeenCalledWith(
        expect.objectContaining({ query: 'support' })
      );
    });

    it('should handle pagination parameters', async () => {
      const mockResults = {
        data: [],
        pagination: {
          total: 100,
          limit: 10,
          offset: 20,
          hasMore: true,
        },
      };

      mockSearchService.searchNumbers = jest.fn().resolvedValue(mockResults);

      const response = await request(app)
        .get('/api/numbers?limit=10&offset=20')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(200);
      expect(mockSearchService.searchNumbers).toHaveBeenCalledWith(
        expect.objectContaining({
          limit: 10,
          offset: 20,
        })
      );
    });

    it('should filter by status', async () => {
      const mockResults = {
        data: [],
        pagination: { total: 0, limit: 50, offset: 0, hasMore: false },
      };

      mockSearchService.searchNumbers = jest.fn().resolvedValue(mockResults);

      const response = await request(app)
        .get('/api/numbers?status=active')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(200);
      expect(mockSearchService.searchNumbers).toHaveBeenCalledWith(
        expect.objectContaining({ filters: expect.objectContaining({ status: 'active' }) })
      );
    });

    it('should filter by subaccount', async () => {
      const mockResults = {
        data: [],
        pagination: { total: 0, limit: 50, offset: 0, hasMore: false },
      };

      mockSearchService.searchNumbers = jest.fn().resolvedValue(mockResults);

      const response = await request(app)
        .get('/api/numbers?subaccount=AC123')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(200);
      expect(mockSearchService.searchNumbers).toHaveBeenCalledWith(
        expect.objectContaining({
          filters: expect.objectContaining({ subaccountSid: 'AC123' }),
        })
      );
    });
  });

  describe('GET /api/numbers/:sid', () => {
    it('should return phone number by SID', async () => {
      const mockNumber = {
        sid: 'PN1',
        phoneNumber: '+15551234567',
        phoneNumberNormalized: '15551234567',
        friendlyName: 'Test Number',
        subaccountSid: 'AC1',
        capabilities: { voice: true, sms: true, mms: false, fax: false },
        status: 'active',
        addressRequirements: 'none',
        beta: false,
        origin: 'twilio',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-04-12T00:00:00.000Z',
      };

      mockDbService.getPhoneNumber = jest.fn().returnValue(mockNumber);

      const response = await request(app)
        .get('/api/numbers/PN1')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockNumber);
    });

    it('should return 404 for non-existent phone number', async () => {
      mockDbService.getPhoneNumber = jest.fn().returnValue(undefined);

      const response = await request(app)
        .get('/api/numbers/PNnonexistent')
        .set('Authorization', 'Bearer test-token');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });
});
