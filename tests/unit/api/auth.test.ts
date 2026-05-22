import request from 'supertest';
import express, { Express } from 'express';
import authRouter from '../../../src/server/api/auth';
import { SessionService } from '../../../src/server/services/session';
import { TwilioClientService } from '../../../src/server/services/twilio';

// Mock dependencies
jest.mock('../../../src/server/services/session');
jest.mock('../../../src/server/services/twilio');

describe('Auth API', () => {
  let app: Express;
  let mockSessionService: jest.Mocked<SessionService>;
  let mockTwilioClient: jest.Mocked<TwilioClientService>;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/api/auth', authRouter);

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

    mockSessionService = new SessionService() as jest.Mocked<SessionService>;
    mockTwilioClient = new TwilioClientService() as jest.Mocked<TwilioClientService>;
  });

  describe('POST /api/auth/login', () => {
    it('should return 400 for missing credentials', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return 400 for invalid Account SID format', async () => {
      const response = await request(app)
        .post('/api/auth/login')
        .send({
          accountSid: 'invalid-sid',
          authToken: 'test-token',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return 401 for invalid Twilio credentials', async () => {
      mockTwilioClient.verifyCredentials = jest.fn().resolvedValue(false);

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
          authToken: 'invalid-token',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('should return session token for valid credentials', async () => {
      const mockToken = 'a'.repeat(64);
      const mockAccount = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        friendlyName: 'Test Account',
        status: 'active',
        type: 'Full',
      };

      mockTwilioClient.verifyCredentials = jest.fn().resolvedValue(true);
      mockTwilioClient.initialize = jest.fn().resolvedValue();
      mockTwilioClient.getAccountInfo = jest.fn().resolvedValue(mockAccount);
      mockSessionService.createSession = jest.fn().returnValue(mockToken);

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
          authToken: 'valid-auth-token',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.token).toBe(mockToken);
      expect(response.body.data.account).toEqual(mockAccount);
      expect(response.body.data.expiresIn).toBe(86400);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should return 401 without Authorization header', async () => {
      const response = await request(app)
        .post('/api/auth/logout');

      expect(response.status).toBe(401);
    });

    it('should successfully logout with valid token', async () => {
      const mockToken = 'a'.repeat(64);
      const mockCredentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-token',
      };

      mockSessionService.getCredentials = jest.fn().returnValue(mockCredentials);
      mockSessionService.deleteSession = jest.fn().returnValue(true);

      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.message).toBe('Logged out successfully');
    });
  });

  describe('GET /api/auth/verify', () => {
    it('should return 401 without Authorization header', async () => {
      const response = await request(app)
        .get('/api/auth/verify');

      expect(response.status).toBe(401);
    });

    it('should return 401 for invalid token', async () => {
      mockSessionService.getCredentials = jest.fn().returnValue(null);

      const response = await request(app)
        .get('/api/auth/verify')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
    });

    it('should return account info for valid token', async () => {
      const mockToken = 'a'.repeat(64);
      const mockCredentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-token',
      };
      const mockAccount = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        friendlyName: 'Test Account',
        status: 'active',
        type: 'Full',
      };

      mockSessionService.getCredentials = jest.fn().returnValue(mockCredentials);
      mockTwilioClient.initialize = jest.fn().resolvedValue();
      mockTwilioClient.getAccountInfo = jest.fn().resolvedValue(mockAccount);

      const response = await request(app)
        .get('/api/auth/verify')
        .set('Authorization', `Bearer ${mockToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.valid).toBe(true);
      expect(response.body.data.account).toEqual(mockAccount);
    });
  });
});
