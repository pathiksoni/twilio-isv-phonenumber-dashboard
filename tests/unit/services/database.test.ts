import { DatabaseService } from '../../../src/server/services/database';
import path from 'path';
import fs from 'fs';

describe('DatabaseService', () => {
  let dbService: DatabaseService;
  const testDbPath = path.join(__dirname, '../../temp/test-db.sqlite');

  beforeAll(() => {
    // Ensure temp directory exists
    const tempDir = path.dirname(testDbPath);
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }
  });

  beforeEach(async () => {
    // Create fresh database for each test
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
    dbService = new DatabaseService(testDbPath);
    await dbService.migrate();
  });

  afterEach(() => {
    dbService.close();
  });

  afterAll(() => {
    // Cleanup test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('checkHealth', () => {
    it('should return true for healthy database', () => {
      expect(dbService.checkHealth()).toBe(true);
    });
  });

  describe('Subaccount Operations', () => {
    const testSubaccount = {
      sid: 'ACtest1234567890abcdef1234567890ab',
      friendlyName: 'Test Subaccount',
      status: 'active',
      parentAccountSid: 'ACparent1234567890abcdef1234567890',
    };

    describe('upsertSubaccount', () => {
      it('should insert new subaccount', () => {
        dbService.upsertSubaccount(testSubaccount);

        const retrieved = dbService.getSubaccount(testSubaccount.sid);
        expect(retrieved).toBeDefined();
        expect(retrieved?.sid).toBe(testSubaccount.sid);
        expect(retrieved?.friendlyName).toBe(testSubaccount.friendlyName);
        expect(retrieved?.status).toBe(testSubaccount.status);
      });

      it('should update existing subaccount', () => {
        dbService.upsertSubaccount(testSubaccount);

        const updatedSubaccount = {
          ...testSubaccount,
          friendlyName: 'Updated Name',
          status: 'suspended',
        };
        dbService.upsertSubaccount(updatedSubaccount);

        const retrieved = dbService.getSubaccount(testSubaccount.sid);
        expect(retrieved?.friendlyName).toBe('Updated Name');
        expect(retrieved?.status).toBe('suspended');
      });
    });

    describe('getAllSubaccounts', () => {
      it('should return empty array when no subaccounts', () => {
        const subaccounts = dbService.getAllSubaccounts();
        expect(subaccounts).toEqual([]);
      });

      it('should return all subaccounts sorted by name', () => {
        dbService.upsertSubaccount({ ...testSubaccount, friendlyName: 'Zebra' });
        dbService.upsertSubaccount({
          ...testSubaccount,
          sid: 'ACtest2',
          friendlyName: 'Alpha',
        });

        const subaccounts = dbService.getAllSubaccounts();
        expect(subaccounts.length).toBe(2);
        expect(subaccounts[0].friendlyName).toBe('Alpha');
        expect(subaccounts[1].friendlyName).toBe('Zebra');
      });
    });

    describe('getGhostSubaccounts', () => {
      it('should return subaccounts with 0 numbers', () => {
        dbService.upsertSubaccount(testSubaccount);

        const ghosts = dbService.getGhostSubaccounts();
        expect(ghosts.length).toBe(1);
        expect(ghosts[0].numberCount).toBe(0);
      });
    });
  });

  describe('Phone Number Operations', () => {
    const testPhoneNumber = {
      sid: 'PNtest1234567890abcdef1234567890ab',
      phoneNumber: '+15551234567',
      friendlyName: 'Test Number',
      subaccountSid: 'ACtest1234567890abcdef1234567890ab',
      capabilities: {
        voice: true,
        sms: true,
        mms: false,
        fax: false,
      },
      status: 'active',
      addressRequirements: 'none',
      beta: false,
      origin: 'twilio',
    };

    beforeEach(() => {
      // Insert subaccount first
      dbService.upsertSubaccount({
        sid: testPhoneNumber.subaccountSid,
        friendlyName: 'Test Subaccount',
        status: 'active',
        parentAccountSid: 'ACparent',
      });
    });

    describe('upsertPhoneNumber', () => {
      it('should insert new phone number', () => {
        dbService.upsertPhoneNumber(testPhoneNumber);

        const retrieved = dbService.getPhoneNumber(testPhoneNumber.sid);
        expect(retrieved).toBeDefined();
        expect(retrieved?.phoneNumber).toBe(testPhoneNumber.phoneNumber);
        expect(retrieved?.capabilities.voice).toBe(true);
        expect(retrieved?.capabilities.sms).toBe(true);
      });

      it('should normalize phone number', () => {
        dbService.upsertPhoneNumber(testPhoneNumber);

        const retrieved = dbService.getPhoneNumber(testPhoneNumber.sid);
        expect(retrieved?.phoneNumberNormalized).toBe('15551234567');
      });

      it('should update existing phone number', () => {
        dbService.upsertPhoneNumber(testPhoneNumber);

        const updated = {
          ...testPhoneNumber,
          friendlyName: 'Updated Name',
          status: 'inactive',
        };
        dbService.upsertPhoneNumber(updated);

        const retrieved = dbService.getPhoneNumber(testPhoneNumber.sid);
        expect(retrieved?.friendlyName).toBe('Updated Name');
        expect(retrieved?.status).toBe('inactive');
      });
    });

    describe('getPhoneNumbersBySubaccount', () => {
      it('should return all numbers for subaccount', () => {
        dbService.upsertPhoneNumber(testPhoneNumber);
        dbService.upsertPhoneNumber({
          ...testPhoneNumber,
          sid: 'PNtest2',
          phoneNumber: '+15551234568',
        });

        const numbers = dbService.getPhoneNumbersBySubaccount(
          testPhoneNumber.subaccountSid
        );
        expect(numbers.length).toBe(2);
      });

      it('should return empty array for subaccount with no numbers', () => {
        const numbers = dbService.getPhoneNumbersBySubaccount('ACnonexistent');
        expect(numbers).toEqual([]);
      });
    });

    describe('getTotalPhoneNumbers', () => {
      it('should return 0 when no numbers', () => {
        expect(dbService.getTotalPhoneNumbers()).toBe(0);
      });

      it('should return correct count', () => {
        dbService.upsertPhoneNumber(testPhoneNumber);
        dbService.upsertPhoneNumber({
          ...testPhoneNumber,
          sid: 'PNtest2',
          phoneNumber: '+15551234568',
        });

        expect(dbService.getTotalPhoneNumbers()).toBe(2);
      });
    });
  });

  describe('Sync Metadata Operations', () => {
    describe('createSyncMetadata', () => {
      it('should create new sync record', () => {
        const syncId = dbService.createSyncMetadata('deep');

        expect(typeof syncId).toBe('number');
        expect(syncId).toBeGreaterThan(0);
      });
    });

    describe('updateSyncMetadata', () => {
      it('should update sync metadata', () => {
        const syncId = dbService.createSyncMetadata('deep');

        dbService.updateSyncMetadata(syncId, {
          status: 'completed',
          totalSubaccounts: 10,
          processedSubaccounts: 10,
        });

        const latest = dbService.getLatestSync();
        expect(latest?.status).toBe('completed');
        expect(latest?.totalSubaccounts).toBe(10);
      });
    });

    describe('getLatestSync', () => {
      it('should return undefined when no syncs', () => {
        expect(dbService.getLatestSync()).toBeUndefined();
      });

      it('should return most recent sync', () => {
        dbService.createSyncMetadata('shallow');
        const latestId = dbService.createSyncMetadata('deep');

        const latest = dbService.getLatestSync();
        expect(latest?.id).toBe(latestId);
        expect(latest?.syncType).toBe('deep');
      });
    });

    describe('getRunningSyncs', () => {
      it('should return only running syncs', () => {
        const id1 = dbService.createSyncMetadata('deep');
        dbService.createSyncMetadata('shallow');
        dbService.updateSyncMetadata(id1, { status: 'completed' });

        const running = dbService.getRunningSyncs();
        expect(running.length).toBe(1);
        expect(running[0].syncType).toBe('shallow');
      });
    });
  });

  describe('Aggregate Statistics', () => {
    beforeEach(() => {
      // Setup test data
      const subaccount1 = {
        sid: 'AC1',
        friendlyName: 'Sub 1',
        status: 'active',
        parentAccountSid: 'ACparent',
      };
      const subaccount2 = {
        sid: 'AC2',
        friendlyName: 'Sub 2',
        status: 'active',
        parentAccountSid: 'ACparent',
      };

      dbService.upsertSubaccount(subaccount1);
      dbService.upsertSubaccount(subaccount2);

      dbService.upsertPhoneNumber({
        sid: 'PN1',
        phoneNumber: '+15551111111',
        friendlyName: 'Number 1',
        subaccountSid: 'AC1',
        capabilities: { voice: true, sms: true, mms: false, fax: false },
        status: 'active',
        addressRequirements: 'none',
        beta: false,
        origin: 'twilio',
      });

      dbService.upsertPhoneNumber({
        sid: 'PN2',
        phoneNumber: '+15552222222',
        friendlyName: 'Number 2',
        subaccountSid: 'AC1',
        capabilities: { voice: true, sms: false, mms: false, fax: false },
        status: 'inactive',
        addressRequirements: 'none',
        beta: false,
        origin: 'twilio',
      });
    });

    describe('getAggregateStats', () => {
      it('should return correct statistics', () => {
        const stats = dbService.getAggregateStats();

        expect(stats.totalSubaccounts).toBe(2);
        expect(stats.totalNumbers).toBe(2);
        expect(stats.activeNumbers).toBe(1);
        expect(stats.inactiveNumbers).toBe(1);
        expect(stats.ghostAccounts).toBe(1); // Sub 2 has no numbers
      });
    });

    describe('getTopSubaccounts', () => {
      it('should return subaccounts sorted by number count', () => {
        const top = dbService.getTopSubaccounts(10);

        expect(top.length).toBe(2);
        expect(top[0].sid).toBe('AC1');
        expect(top[0].numberCount).toBe(2);
        expect(top[1].sid).toBe('AC2');
        expect(top[1].numberCount).toBe(0);
      });

      it('should respect limit parameter', () => {
        const top = dbService.getTopSubaccounts(1);
        expect(top.length).toBe(1);
      });
    });
  });

  describe('rebuildFTSIndex', () => {
    it('should rebuild FTS5 index without errors', () => {
      expect(() => dbService.rebuildFTSIndex()).not.toThrow();
    });
  });
});
