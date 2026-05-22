import crypto from 'crypto';
import type { TwilioCredentials } from '../../shared/types';

interface Session {
  token: string;
  credentials: TwilioCredentials;
  createdAt: Date;
  lastAccessedAt: Date;
}

/**
 * In-memory session store
 * For production, consider using Redis or a database
 */
class SessionService {
  private sessions: Map<string, Session> = new Map();
  private readonly SESSION_TIMEOUT = 24 * 60 * 60 * 1000; // 24 hours

  /**
   * Create a new session with credentials
   */
  public createSession(credentials: TwilioCredentials): string {
    const token = this.generateToken();
    const session: Session = {
      token,
      credentials,
      createdAt: new Date(),
      lastAccessedAt: new Date(),
    };

    this.sessions.set(token, session);
    this.cleanupExpiredSessions();

    return token;
  }

  /**
   * Get credentials by session token
   */
  public getCredentials(token: string): TwilioCredentials | null {
    const session = this.sessions.get(token);

    if (!session) {
      return null;
    }

    // Check if session expired
    const now = new Date().getTime();
    const sessionAge = now - session.lastAccessedAt.getTime();

    if (sessionAge > this.SESSION_TIMEOUT) {
      this.sessions.delete(token);
      return null;
    }

    // Update last accessed time
    session.lastAccessedAt = new Date();
    return session.credentials;
  }

  /**
   * Validate session token
   */
  public isValidSession(token: string): boolean {
    return this.getCredentials(token) !== null;
  }

  /**
   * Delete session (logout)
   */
  public deleteSession(token: string): void {
    this.sessions.delete(token);
  }

  /**
   * Generate secure random token
   */
  private generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Clean up expired sessions
   */
  private cleanupExpiredSessions(): void {
    const now = new Date().getTime();

    for (const [token, session] of this.sessions.entries()) {
      const sessionAge = now - session.lastAccessedAt.getTime();
      if (sessionAge > this.SESSION_TIMEOUT) {
        this.sessions.delete(token);
      }
    }
  }

  /**
   * Get session count (for monitoring)
   */
  public getSessionCount(): number {
    return this.sessions.size;
  }
}

// Singleton instance
let sessionService: SessionService;

export function getSessionService(): SessionService {
  if (!sessionService) {
    sessionService = new SessionService();
  }
  return sessionService;
}
