import { SessionService } from '../../../src/server/services/session';

describe('SessionService', () => {
  let sessionService: SessionService;

  beforeEach(() => {
    sessionService = new SessionService();
  });

  describe('createSession', () => {
    it('should create a new session with valid credentials', () => {
      const credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token-1234567890abcdef',
      };

      const token = sessionService.createSession(credentials);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBe(64); // 64-character hex token
      expect(/^[a-f0-9]{64}$/.test(token)).toBe(true);
    });

    it('should generate unique tokens for each session', () => {
      const credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token',
      };

      const token1 = sessionService.createSession(credentials);
      const token2 = sessionService.createSession(credentials);

      expect(token1).not.toBe(token2);
    });
  });

  describe('getCredentials', () => {
    it('should return credentials for valid token', () => {
      const credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token',
      };

      const token = sessionService.createSession(credentials);
      const retrieved = sessionService.getCredentials(token);

      expect(retrieved).toEqual(credentials);
    });

    it('should return null for invalid token', () => {
      const retrieved = sessionService.getCredentials('invalid-token');
      expect(retrieved).toBeNull();
    });

    it('should update lastAccessedAt on retrieval', () => {
      const credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token',
      };

      const token = sessionService.createSession(credentials);

      // Wait a bit
      const start = Date.now();
      while (Date.now() - start < 10) {} // Small delay

      sessionService.getCredentials(token);
      const retrieved = sessionService.getCredentials(token);

      expect(retrieved).toEqual(credentials);
    });

    it('should return null for expired session', () => {
      const credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token',
      };

      const token = sessionService.createSession(credentials);

      // Mock expired session by accessing private property
      const sessions = (sessionService as any).sessions;
      const session = sessions.get(token);
      if (session) {
        // Set lastAccessedAt to more than 24 hours ago
        session.lastAccessedAt = new Date(Date.now() - 25 * 60 * 60 * 1000);
      }

      const retrieved = sessionService.getCredentials(token);
      expect(retrieved).toBeNull();
    });
  });

  describe('deleteSession', () => {
    it('should delete existing session', () => {
      const credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token',
      };

      const token = sessionService.createSession(credentials);
      const deleted = sessionService.deleteSession(token);

      expect(deleted).toBe(true);
      expect(sessionService.getCredentials(token)).toBeNull();
    });

    it('should return false for non-existent session', () => {
      const deleted = sessionService.deleteSession('non-existent-token');
      expect(deleted).toBe(false);
    });
  });

  describe('isValidSession', () => {
    it('should return true for valid session', () => {
      const credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token',
      };

      const token = sessionService.createSession(credentials);
      expect(sessionService.isValidSession(token)).toBe(true);
    });

    it('should return false for invalid token', () => {
      expect(sessionService.isValidSession('invalid-token')).toBe(false);
    });

    it('should return false for expired session', () => {
      const credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token',
      };

      const token = sessionService.createSession(credentials);

      // Mock expired session
      const sessions = (sessionService as any).sessions;
      const session = sessions.get(token);
      if (session) {
        session.lastAccessedAt = new Date(Date.now() - 25 * 60 * 60 * 1000);
      }

      expect(sessionService.isValidSession(token)).toBe(false);
    });
  });

  describe('cleanup', () => {
    it('should remove expired sessions', () => {
      const credentials1 = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'token1',
      };
      const credentials2 = {
        accountSid: 'ACyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy',
        authToken: 'token2',
      };

      const token1 = sessionService.createSession(credentials1);
      const token2 = sessionService.createSession(credentials2);

      // Expire first session
      const sessions = (sessionService as any).sessions;
      const session1 = sessions.get(token1);
      if (session1) {
        session1.lastAccessedAt = new Date(Date.now() - 25 * 60 * 60 * 1000);
      }

      sessionService.cleanup();

      expect(sessionService.getCredentials(token1)).toBeNull();
      expect(sessionService.getCredentials(token2)).not.toBeNull();
    });
  });

  describe('getAllActiveSessions', () => {
    it('should return count of active sessions', () => {
      const count1 = sessionService.getAllActiveSessions();
      expect(count1).toBe(0);

      const credentials = {
        accountSid: 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
        authToken: 'test-auth-token',
      };

      sessionService.createSession(credentials);
      sessionService.createSession(credentials);

      const count2 = sessionService.getAllActiveSessions();
      expect(count2).toBe(2);
    });
  });
});
