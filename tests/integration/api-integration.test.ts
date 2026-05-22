/**
 * Integration tests for API endpoints
 * Tests the full request/response cycle with real database
 */

import request from 'supertest';
import express, { Express } from 'express';
import path from 'path';
import fs from 'fs';
import { DatabaseService } from '../../src/server/services/database';
import { SessionService } from '../../src/server/services/session';
import authRouter from '../../src/server/api/auth';
import aggregatesRouter from '../../src/server/api/aggregates';
import subaccountsRouter from '../../src/server/api/subaccounts';
import { errorHandler } from '../../src/server/middleware/errorHandler';

describe('API Integration Tests', () => {
  let app: Express;
  let dbService: DatabaseService;
  let sessionService: SessionService;
  let authToken: string;
  const testDbPath = path.join(__dirname, '../temp/integration-test.db');

  beforeAll(async () => {
    // Setup test database
    const tempDir = path.dirname(testDbPath);
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    // Initialize services
    dbService = new DatabaseService(testDbPath);
    await dbService.migrate();
    sessionService = new SessionService();

    // Setup Express app
    app = express();
    app.use(express.json());

    // Mount routes
    app.use('/api/auth', authRouter);
    app.use('/api/aggregates', aggregatesRouter);
    app.use('/api/subaccounts', subaccountsRouter);

    // Error handler
    app.use(errorHandler);

    // Create test data
    await setupTestData();
  });

  afterAll(() => {
    dbService.close();

    // Cleanup test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  async function setupTestData() {
    // Insert test subaccounts
    dbService.upsertSubaccount({
      sid: 'AC1test',
      friendlyName: 'Test Subaccount 1',
      status: 'active',
      parentAccountSid: 'ACparent',
    });

    dbService.upsertSubaccount({
      sid: 'AC2test',
      friendlyName: 'Test Subaccount 2',
      status: 'active',
      parentAccountSid: 'ACparent',
    });

    // Insert test phone numbers
    dbService.upsertPhoneNumber({
      sid: 'PN1test',
      phoneNumber: '+15551111111',
      friendlyName: 'Test Number 1',
      subaccountSid: 'AC1test',
      capabilities: { voice: true, sms: true, mms: false, fax: false },
      status: 'active',
      addressRequirements: 'none',
      beta: false,
      origin: 'twilio',
    });

    dbService.upsertPhoneNumber({
      sid: 'PN2test',
      phoneNumber: '+15552222222',
      friendlyName: 'Test Number 2',
      subaccountSid: 'AC1test',
      capabilities: { voice: true, sms: false, mms: false, fax: false },
      status: 'inactive',
      addressRequirements: 'none',
      beta: false,
      origin: 'twilio',
    });

    // Create auth token
    authToken = sessionService.createSession({
      accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
      authToken: 'test-auth-token',
    });
  }

  describe('Authentication Flow', () => {
    it('should reject requests without auth token', async () => {
      const response = await request(app).get('/api/aggregates');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('should accept requests with valid auth token', async () => {
      const response = await request(app)
        .get('/api/aggregates')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('Aggregates API', () => {
    it('should return correct statistics', async () => {
      const response = await request(app)
        .get('/api/aggregates')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.totalSubaccounts).toBe(2);
      expect(response.body.data.totalNumbers).toBe(2);
      expect(response.body.data.activeNumbers).toBe(1);
      expect(response.body.data.inactiveNumbers).toBe(1);
      expect(response.body.data.ghostAccounts).toBe(1); // AC2test has no numbers
    });

    it('should return top subaccounts', async () => {
      const response = await request(app)
        .get('/api/aggregates/top?limit=5')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.data[0].sid).toBe('AC1test');
      expect(response.body.data[0].numberCount).toBe(2);
    });
  });

  describe('Subaccounts API', () => {
    it('should list all subaccounts', async () => {
      const response = await request(app)
        .get('/api/subaccounts')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.data[0].friendlyName).toBe('Test Subaccount 1');
    });

    it('should get single subaccount', async () => {
      const response = await request(app)
        .get('/api/subaccounts/AC1test')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.sid).toBe('AC1test');
      expect(response.body.data.friendlyName).toBe('Test Subaccount 1');
    });

    it('should get phone numbers for subaccount', async () => {
      const response = await request(app)
        .get('/api/subaccounts/AC1test/numbers')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.data[0].phoneNumber).toBe('+15551111111');
    });

    it('should return ghost subaccounts', async () => {
      const response = await request(app)
        .get('/api/subaccounts/ghosts')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].sid).toBe('AC2test');
      expect(response.body.data[0].numberCount).toBe(0);
    });

    it('should return 404 for non-existent subaccount', async () => {
      const response = await request(app)
        .get('/api/subaccounts/ACnonexistent')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });
  });

  describe('End-to-End Data Flow', () => {
    it('should maintain data consistency across operations', async () => {
      // 1. Check initial state
      const initialStats = await request(app)
        .get('/api/aggregates')
        .set('Authorization', `Bearer ${authToken}`);

      expect(initialStats.body.data.totalNumbers).toBe(2);

      // 2. Add new phone number
      dbService.upsertPhoneNumber({
        sid: 'PN3test',
        phoneNumber: '+15553333333',
        friendlyName: 'Test Number 3',
        subaccountSid: 'AC2test',
        capabilities: { voice: true, sms: true, mms: true, fax: false },
        status: 'active',
        addressRequirements: 'none',
        beta: false,
        origin: 'twilio',
      });

      // 3. Verify stats updated
      const updatedStats = await request(app)
        .get('/api/aggregates')
        .set('Authorization', `Bearer ${authToken}`);

      expect(updatedStats.body.data.totalNumbers).toBe(3);
      expect(updatedStats.body.data.ghostAccounts).toBe(0); // AC2test now has 1 number

      // 4. Verify subaccount shows the new number
      const subaccountNumbers = await request(app)
        .get('/api/subaccounts/AC2test/numbers')
        .set('Authorization', `Bearer ${authToken}`);

      expect(subaccountNumbers.body.data).toHaveLength(1);
      expect(subaccountNumbers.body.data[0].sid).toBe('PN3test');
    });
  });
});
