import crypto from 'crypto';
import { machineIdSync } from 'node-machine-id';
import { getDatabaseService } from './database';
import type { TwilioCredentials } from '../../shared/types';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 16; // 128 bits
const SALT_LENGTH = 32;

export class EncryptionService {
  private machineId: string;
  private db = getDatabaseService();

  constructor() {
    try {
      // Get machine-specific identifier
      this.machineId = machineIdSync();
    } catch (error) {
      console.warn('Could not get machine ID, using fallback');
      // Fallback: use a combination of platform-specific data
      this.machineId = crypto
        .createHash('sha256')
        .update(process.platform + process.arch + process.env.USER || 'default')
        .digest('hex');
    }
  }

  /**
   * Derive encryption key from machine ID and password
   */
  private deriveKey(password: string): Buffer {
    // Use machine ID as salt
    const salt = crypto.createHash('sha256').update(this.machineId).digest().slice(0, SALT_LENGTH);

    // Derive key using PBKDF2
    return crypto.pbkdf2Sync(password, salt, 100000, KEY_LENGTH, 'sha256');
  }

  /**
   * Get or create encryption password
   */
  private getEncryptionPassword(): string {
    // Use environment variable or derive from machine ID
    const envPassword = process.env.SESSION_SECRET;
    if (envPassword && envPassword !== 'your-secret-key-here-change-in-production') {
      return envPassword;
    }

    // Fallback: derive from machine ID
    return crypto.createHash('sha256').update(this.machineId).digest('hex');
  }

  /**
   * Encrypt data using AES-256-GCM
   */
  private encrypt(plaintext: string): {
    encrypted: string;
    iv: string;
    authTag: string;
  } {
    const key = this.deriveKey(this.getEncryptionPassword());
    const iv = crypto.randomBytes(IV_LENGTH);

    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
    };
  }

  /**
   * Decrypt data using AES-256-GCM
   */
  private decrypt(encrypted: string, iv: string, authTag: string): string {
    const key = this.deriveKey(this.getEncryptionPassword());

    const decipher = crypto.createDecipheriv(
      ALGORITHM,
      key,
      Buffer.from(iv, 'hex')
    );

    decipher.setAuthTag(Buffer.from(authTag, 'hex'));

    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  /**
   * Save encrypted credentials to database
   */
  public saveCredentials(
    credentials: TwilioCredentials,
    storageMode: 'session' | 'encrypted' = 'encrypted'
  ): void {
    const encryptedAccountSid = this.encrypt(credentials.accountSid);
    const encryptedAuthToken = this.encrypt(credentials.authToken);

    const stmt = this.db.getDb().prepare(`
      INSERT INTO credentials (
        id, account_sid_encrypted, auth_token_encrypted,
        iv, auth_tag, storage_mode
      )
      VALUES (1, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        account_sid_encrypted = ?,
        auth_token_encrypted = ?,
        iv = ?,
        auth_tag = ?,
        storage_mode = ?,
        updated_at = CURRENT_TIMESTAMP
    `);

    // Store IVs and auth tags separately, joined with |
    const iv = `${encryptedAccountSid.iv}|${encryptedAuthToken.iv}`;
    const authTag = `${encryptedAccountSid.authTag}|${encryptedAuthToken.authTag}`;

    stmt.run(
      encryptedAccountSid.encrypted,
      encryptedAuthToken.encrypted,
      iv,
      authTag,
      storageMode,
      // For ON CONFLICT clause
      encryptedAccountSid.encrypted,
      encryptedAuthToken.encrypted,
      iv,
      authTag,
      storageMode
    );

    console.log(`Credentials saved with ${storageMode} mode`);
  }

  /**
   * Load and decrypt credentials from database
   */
  public loadCredentials(): TwilioCredentials | null {
    const stmt = this.db.getDb().prepare(`
      SELECT
        account_sid_encrypted as accountSidEncrypted,
        auth_token_encrypted as authTokenEncrypted,
        iv,
        auth_tag as authTag,
        storage_mode as storageMode
      FROM credentials
      WHERE id = 1
    `);

    const result = stmt.get() as
      | {
          accountSidEncrypted: string;
          authTokenEncrypted: string;
          iv: string;
          authTag: string;
          storageMode: string;
        }
      | undefined;

    if (!result) {
      return null;
    }

    try {
      // Split IVs and auth tags (separated by |)
      const [accountSidIv, authTokenIv] = result.iv.split('|');
      const [accountSidAuthTag, authTokenAuthTag] = result.authTag.split('|');

      const accountSid = this.decrypt(
        result.accountSidEncrypted,
        accountSidIv,
        accountSidAuthTag
      );

      const authToken = this.decrypt(
        result.authTokenEncrypted,
        authTokenIv,
        authTokenAuthTag
      );

      return { accountSid, authToken };
    } catch (error) {
      console.error('Failed to decrypt credentials:', error);
      throw new Error(
        'Credentials decryption failed. They may have been encrypted on a different machine.'
      );
    }
  }

  /**
   * Delete credentials from database
   */
  public deleteCredentials(): void {
    const stmt = this.db.getDb().prepare('DELETE FROM credentials WHERE id = 1');
    stmt.run();
    console.log('Credentials deleted');
  }

  /**
   * Check if credentials exist
   */
  public hasCredentials(): boolean {
    const stmt = this.db.getDb().prepare('SELECT 1 FROM credentials WHERE id = 1');
    const result = stmt.get();
    return result !== undefined;
  }

  /**
   * Get storage mode
   */
  public getStorageMode(): 'session' | 'encrypted' | null {
    const stmt = this.db.getDb().prepare(`
      SELECT storage_mode as storageMode
      FROM credentials
      WHERE id = 1
    `);

    const result = stmt.get() as { storageMode: 'session' | 'encrypted' } | undefined;
    return result ? result.storageMode : null;
  }

  /**
   * Validate credentials format (without decryption)
   */
  public validateCredentialsFormat(credentials: TwilioCredentials): boolean {
    const { accountSid, authToken } = credentials;

    // Twilio Account SID format: AC + 32 hex characters
    const accountSidRegex = /^AC[a-f0-9]{32}$/i;
    if (!accountSidRegex.test(accountSid)) {
      return false;
    }

    // Twilio Auth Token: 32 hex characters
    if (!authToken || authToken.length !== 32) {
      return false;
    }

    return true;
  }

  /**
   * Get machine ID (for debugging/info purposes)
   */
  public getMachineId(): string {
    // Return a hash instead of the actual machine ID for security
    return crypto.createHash('sha256').update(this.machineId).digest('hex').slice(0, 16);
  }
}

// In-memory storage for session-only mode
let sessionCredentials: TwilioCredentials | null = null;

/**
 * Session-only credentials storage (memory only, cleared on restart)
 */
export class SessionCredentialsService {
  public saveCredentials(credentials: TwilioCredentials): void {
    sessionCredentials = credentials;
    console.log('Credentials saved in session (memory only)');
  }

  public loadCredentials(): TwilioCredentials | null {
    return sessionCredentials;
  }

  public deleteCredentials(): void {
    sessionCredentials = null;
    console.log('Session credentials cleared');
  }

  public hasCredentials(): boolean {
    return sessionCredentials !== null;
  }
}

// Singleton instances
let encryptionInstance: EncryptionService | null = null;
let sessionInstance: SessionCredentialsService | null = null;

export function getEncryptionService(): EncryptionService {
  if (!encryptionInstance) {
    encryptionInstance = new EncryptionService();
  }
  return encryptionInstance;
}

export function getSessionCredentialsService(): SessionCredentialsService {
  if (!sessionInstance) {
    sessionInstance = new SessionCredentialsService();
  }
  return sessionInstance;
}

/**
 * Helper: Get credentials regardless of storage mode
 */
export function getCredentials(): TwilioCredentials | null {
  // Try encrypted storage first
  const encryptionService = getEncryptionService();
  if (encryptionService.hasCredentials()) {
    try {
      return encryptionService.loadCredentials();
    } catch (error) {
      console.error('Failed to load encrypted credentials:', error);
    }
  }

  // Try session storage
  const sessionService = getSessionCredentialsService();
  return sessionService.loadCredentials();
}
