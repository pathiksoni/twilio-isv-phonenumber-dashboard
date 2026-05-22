import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { DEFAULT_CONFIG } from '../../shared/constants';
import type {
  Subaccount,
  PhoneNumber,
  SyncMetadata,
  PhoneCapabilities,
} from '../../shared/types';

export class DatabaseService {
  private db: Database.Database;

  constructor(dbPath: string = DEFAULT_CONFIG.DB_PATH) {

    // Ensure data directory exists
    const dataDir = path.dirname(dbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // Initialize database
    this.db = new Database(dbPath);

    // Enable WAL mode for better concurrent access
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('foreign_keys = ON');

    console.log(`Database initialized at: ${dbPath}`);
  }

  /**
   * Run initial database migrations
   */
  public async migrate(): Promise<void> {
    const migrationsDir = path.join(__dirname, '../../../migrations');

    // Check if migrations directory exists
    if (!fs.existsSync(migrationsDir)) {
      console.log('No migrations directory found, skipping migrations');
      return;
    }

    const migrationFiles = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    // Ensure schema_version table exists
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_version (
        version INTEGER PRIMARY KEY,
        applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        description TEXT
      )
    `);

    // Get applied migrations
    const appliedVersions = new Set(
      this.db
        .prepare('SELECT version FROM schema_version')
        .all()
        .map((row: any) => row.version)
    );

    for (const file of migrationFiles) {
      // Extract version number from filename (e.g., "001_initial_schema.sql" -> 1)
      const versionMatch = file.match(/^(\d+)_/);
      const version = versionMatch ? parseInt(versionMatch[1], 10) : null;

      // Skip if already applied
      if (version && appliedVersions.has(version)) {
        console.log(`Migration ${file} already applied, skipping`);
        continue;
      }

      const migrationPath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(migrationPath, 'utf-8');

      console.log(`Running migration: ${file}`);

      try {
        this.db.exec(sql);
        console.log(`Migration ${file} completed successfully`);
      } catch (error: any) {
        // If error is about duplicate version, it's okay - migration was already applied
        if (error.message && error.message.includes('UNIQUE constraint failed: schema_version.version')) {
          console.log(`Migration ${file} already applied (version conflict)`);
          continue;
        }
        console.error(`Migration ${file} failed:`, error);
        throw error;
      }
    }
  }

  /**
   * Check database health
   */
  public checkHealth(): boolean {
    try {
      const result = this.db.prepare('SELECT 1 as healthy').get();
      return result !== undefined;
    } catch (error) {
      console.error('Database health check failed:', error);
      return false;
    }
  }

  /**
   * Close database connection
   */
  public close(): void {
    this.db.close();
    console.log('Database connection closed');
  }

  // ============================================
  // Subaccount Operations
  // ============================================

  /**
   * Insert or update subaccount
   */
  public upsertSubaccount(subaccount: Omit<Subaccount, 'createdAt' | 'updatedAt'>): void {
    const stmt = this.db.prepare(`
      INSERT INTO subaccounts (sid, friendly_name, status, parent_account_sid, last_sync_at)
      VALUES (@sid, @friendlyName, @status, @parentAccountSid, CURRENT_TIMESTAMP)
      ON CONFLICT(sid) DO UPDATE SET
        friendly_name = @friendlyName,
        status = @status,
        parent_account_sid = @parentAccountSid,
        last_sync_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
    `);

    stmt.run({
      sid: subaccount.sid,
      friendlyName: subaccount.friendlyName,
      status: subaccount.status,
      parentAccountSid: subaccount.parentAccountSid || null,
    });
  }

  /**
   * Batch insert/update subaccounts
   */
  public upsertSubaccounts(subaccounts: Omit<Subaccount, 'createdAt' | 'updatedAt'>[]): void {
    const insert = this.db.transaction((accounts) => {
      for (const account of accounts) {
        this.upsertSubaccount(account);
      }
    });

    insert(subaccounts);
  }

  /**
   * Get all subaccounts
   */
  public getAllSubaccounts(): Subaccount[] {
    const stmt = this.db.prepare(`
      SELECT
        sid,
        friendly_name as friendlyName,
        status,
        parent_account_sid as parentAccountSid,
        number_count as numberCount,
        created_at as createdAt,
        updated_at as updatedAt,
        last_sync_at as lastSyncAt
      FROM subaccounts
      ORDER BY friendly_name
    `);

    return stmt.all() as Subaccount[];
  }

  /**
   * Get subaccount by SID
   */
  public getSubaccount(sid: string): Subaccount | undefined {
    const stmt = this.db.prepare(`
      SELECT
        sid,
        friendly_name as friendlyName,
        status,
        parent_account_sid as parentAccountSid,
        number_count as numberCount,
        created_at as createdAt,
        updated_at as updatedAt,
        last_sync_at as lastSyncAt
      FROM subaccounts
      WHERE sid = ?
    `);

    return stmt.get(sid) as Subaccount | undefined;
  }

  /**
   * Get ghost subaccounts (with 0 numbers)
   */
  public getGhostSubaccounts(): Subaccount[] {
    const stmt = this.db.prepare(`
      SELECT
        sid,
        friendly_name as friendlyName,
        status,
        parent_account_sid as parentAccountSid,
        number_count as numberCount,
        created_at as createdAt,
        updated_at as updatedAt,
        last_sync_at as lastSyncAt
      FROM subaccounts
      WHERE number_count = 0
      ORDER BY friendly_name
    `);

    return stmt.all() as Subaccount[];
  }

  // ============================================
  // Phone Number Operations
  // ============================================

  /**
   * Normalize phone number (remove non-digits)
   */
  private normalizePhoneNumber(phoneNumber: string): string {
    return phoneNumber.replace(/\D/g, '');
  }

  /**
   * Insert or update phone number
   */
  public upsertPhoneNumber(
    phoneNumber: Omit<PhoneNumber, 'createdAt' | 'updatedAt' | 'phoneNumberNormalized'>
  ): void {
    const stmt = this.db.prepare(`
      INSERT INTO phone_numbers (
        sid, phone_number, phone_number_normalized, friendly_name,
        subaccount_sid, capabilities, status, address_requirements, beta, origin
      )
      VALUES (
        @sid, @phoneNumber, @phoneNumberNormalized, @friendlyName,
        @subaccountSid, @capabilities, @status, @addressRequirements, @beta, @origin
      )
      ON CONFLICT(sid) DO UPDATE SET
        phone_number = @phoneNumber,
        phone_number_normalized = @phoneNumberNormalized,
        friendly_name = @friendlyName,
        subaccount_sid = @subaccountSid,
        capabilities = @capabilities,
        status = @status,
        address_requirements = @addressRequirements,
        beta = @beta,
        origin = @origin,
        updated_at = CURRENT_TIMESTAMP
    `);

    stmt.run({
      sid: phoneNumber.sid,
      phoneNumber: phoneNumber.phoneNumber,
      phoneNumberNormalized: this.normalizePhoneNumber(phoneNumber.phoneNumber),
      friendlyName: phoneNumber.friendlyName || null,
      subaccountSid: phoneNumber.subaccountSid,
      capabilities: JSON.stringify(phoneNumber.capabilities),
      status: phoneNumber.status,
      addressRequirements: phoneNumber.addressRequirements || null,
      beta: phoneNumber.beta ? 1 : 0,
      origin: phoneNumber.origin || null,
    });
  }

  /**
   * Batch insert/update phone numbers
   */
  public upsertPhoneNumbers(
    phoneNumbers: Omit<PhoneNumber, 'createdAt' | 'updatedAt' | 'phoneNumberNormalized'>[]
  ): void {
    const insert = this.db.transaction((numbers) => {
      for (const number of numbers) {
        this.upsertPhoneNumber(number);
      }
    });

    insert(phoneNumbers);
  }

  /**
   * Get phone number by SID
   */
  public getPhoneNumber(sid: string): PhoneNumber | undefined {
    const stmt = this.db.prepare(`
      SELECT
        sid,
        phone_number as phoneNumber,
        phone_number_normalized as phoneNumberNormalized,
        friendly_name as friendlyName,
        subaccount_sid as subaccountSid,
        capabilities,
        status,
        address_requirements as addressRequirements,
        beta,
        origin,
        voice_url as voiceUrl,
        voice_method as voiceMethod,
        voice_fallback_url as voiceFallbackUrl,
        voice_fallback_method as voiceFallbackMethod,
        sms_url as smsUrl,
        sms_method as smsMethod,
        sms_fallback_url as smsFallbackUrl,
        sms_fallback_method as smsFallbackMethod,
        status_callback as statusCallback,
        status_callback_method as statusCallbackMethod,
        created_at as createdAt,
        updated_at as updatedAt
      FROM phone_numbers
      WHERE sid = ?
    `);

    const result = stmt.get(sid) as any;
    if (!result) return undefined;

    return {
      ...result,
      capabilities: JSON.parse(result.capabilities) as PhoneCapabilities,
      beta: Boolean(result.beta),
    };
  }

  /**
   * Get all phone numbers for a subaccount
   */
  public getPhoneNumbersBySubaccount(subaccountSid: string): PhoneNumber[] {
    const stmt = this.db.prepare(`
      SELECT
        sid,
        phone_number as phoneNumber,
        phone_number_normalized as phoneNumberNormalized,
        friendly_name as friendlyName,
        subaccount_sid as subaccountSid,
        capabilities,
        status,
        address_requirements as addressRequirements,
        beta,
        origin,
        voice_url as voiceUrl,
        voice_method as voiceMethod,
        voice_fallback_url as voiceFallbackUrl,
        voice_fallback_method as voiceFallbackMethod,
        sms_url as smsUrl,
        sms_method as smsMethod,
        sms_fallback_url as smsFallbackUrl,
        sms_fallback_method as smsFallbackMethod,
        status_callback as statusCallback,
        status_callback_method as statusCallbackMethod,
        created_at as createdAt,
        updated_at as updatedAt
      FROM phone_numbers
      WHERE subaccount_sid = ?
      ORDER BY phone_number
    `);

    const results = stmt.all(subaccountSid) as any[];
    return results.map((r) => ({
      ...r,
      capabilities: JSON.parse(r.capabilities) as PhoneCapabilities,
      beta: Boolean(r.beta),
    }));
  }

  /**
   * Get total count of phone numbers
   */
  public getTotalPhoneNumbers(): number {
    const stmt = this.db.prepare('SELECT COUNT(*) as count FROM phone_numbers');
    const result = stmt.get() as { count: number } | undefined;
    return result?.count || 0;
  }

  /**
   * Update phone number
   */
  public updatePhoneNumber(sid: string, updates: Partial<PhoneNumber>): void {
    const fields: string[] = [];
    const values: any[] = [];

    if (updates.friendlyName !== undefined) {
      fields.push('friendly_name = ?');
      values.push(updates.friendlyName);
    }

    if (updates.voiceUrl !== undefined) {
      fields.push('voice_url = ?');
      values.push(updates.voiceUrl);
    }

    if (updates.voiceMethod !== undefined) {
      fields.push('voice_method = ?');
      values.push(updates.voiceMethod);
    }

    if (updates.voiceFallbackUrl !== undefined) {
      fields.push('voice_fallback_url = ?');
      values.push(updates.voiceFallbackUrl);
    }

    if (updates.voiceFallbackMethod !== undefined) {
      fields.push('voice_fallback_method = ?');
      values.push(updates.voiceFallbackMethod);
    }

    if (updates.smsUrl !== undefined) {
      fields.push('sms_url = ?');
      values.push(updates.smsUrl);
    }

    if (updates.smsMethod !== undefined) {
      fields.push('sms_method = ?');
      values.push(updates.smsMethod);
    }

    if (updates.smsFallbackUrl !== undefined) {
      fields.push('sms_fallback_url = ?');
      values.push(updates.smsFallbackUrl);
    }

    if (updates.smsFallbackMethod !== undefined) {
      fields.push('sms_fallback_method = ?');
      values.push(updates.smsFallbackMethod);
    }

    if (updates.statusCallback !== undefined) {
      fields.push('status_callback = ?');
      values.push(updates.statusCallback);
    }

    if (updates.statusCallbackMethod !== undefined) {
      fields.push('status_callback_method = ?');
      values.push(updates.statusCallbackMethod);
    }

    if (fields.length === 0) return;

    fields.push('updated_at = ?');
    values.push(new Date().toISOString());
    values.push(sid);

    const sql = `UPDATE phone_numbers SET ${fields.join(', ')} WHERE sid = ?`;
    this.db.prepare(sql).run(...values);
  }

  // ============================================
  // Sync Metadata Operations
  // ============================================

  /**
   * Create new sync metadata record
   */
  public createSyncMetadata(syncType: 'shallow' | 'deep' | 'delta'): number {
    const stmt = this.db.prepare(`
      INSERT INTO sync_metadata (sync_type, status)
      VALUES (?, 'running')
    `);

    const result = stmt.run(syncType);
    return result.lastInsertRowid as number;
  }

  /**
   * Update sync metadata
   */
  public updateSyncMetadata(id: number, updates: Partial<SyncMetadata>): void {
    const fields: string[] = [];
    const values: any = {};

    if (updates.status) {
      fields.push('status = @status');
      values.status = updates.status;
    }
    if (updates.completedAt) {
      fields.push('completed_at = @completedAt');
      values.completedAt = updates.completedAt;
    }
    if (updates.totalSubaccounts !== undefined) {
      fields.push('total_subaccounts = @totalSubaccounts');
      values.totalSubaccounts = updates.totalSubaccounts;
    }
    if (updates.processedSubaccounts !== undefined) {
      fields.push('processed_subaccounts = @processedSubaccounts');
      values.processedSubaccounts = updates.processedSubaccounts;
    }
    if (updates.totalNumbers !== undefined) {
      fields.push('total_numbers = @totalNumbers');
      values.totalNumbers = updates.totalNumbers;
    }
    if (updates.processedNumbers !== undefined) {
      fields.push('processed_numbers = @processedNumbers');
      values.processedNumbers = updates.processedNumbers;
    }
    if (updates.errors) {
      fields.push('errors = @errors');
      values.errors = updates.errors;
    }
    if (updates.checkpointSid) {
      fields.push('checkpoint_sid = @checkpointSid');
      values.checkpointSid = updates.checkpointSid;
    }

    if (fields.length === 0) return;

    const stmt = this.db.prepare(`
      UPDATE sync_metadata
      SET ${fields.join(', ')}
      WHERE id = @id
    `);

    stmt.run({ ...values, id });
  }

  /**
   * Get latest sync metadata
   */
  public getLatestSync(): SyncMetadata | undefined {
    const stmt = this.db.prepare(`
      SELECT
        id,
        sync_type as syncType,
        started_at as startedAt,
        completed_at as completedAt,
        status,
        total_subaccounts as totalSubaccounts,
        processed_subaccounts as processedSubaccounts,
        total_numbers as totalNumbers,
        processed_numbers as processedNumbers,
        errors,
        checkpoint_sid as checkpointSid
      FROM sync_metadata
      ORDER BY id DESC
      LIMIT 1
    `);

    return stmt.get() as SyncMetadata | undefined;
  }

  /**
   * Get running sync
   */
  public getRunningSyncs(): SyncMetadata[] {
    const stmt = this.db.prepare(`
      SELECT
        id,
        sync_type as syncType,
        started_at as startedAt,
        completed_at as completedAt,
        status,
        total_subaccounts as totalSubaccounts,
        processed_subaccounts as processedSubaccounts,
        total_numbers as totalNumbers,
        processed_numbers as processedNumbers,
        errors,
        checkpoint_sid as checkpointSid
      FROM sync_metadata
      WHERE status = 'running'
      ORDER BY id DESC
    `);

    return stmt.all() as SyncMetadata[];
  }

  // ============================================
  // Aggregate Stats Operations
  // ============================================

  /**
   * Get aggregate statistics
   */
  public getAggregateStats() {
    const stmt = this.db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM subaccounts) as totalSubaccounts,
        (SELECT COUNT(*) FROM phone_numbers) as totalNumbers,
        (SELECT COUNT(*) FROM subaccounts WHERE number_count = 0) as ghostAccounts,
        (SELECT COUNT(*) FROM phone_numbers WHERE status = 'active') as activeNumbers,
        (SELECT COUNT(*) FROM phone_numbers WHERE status = 'inactive') as inactiveNumbers,
        (SELECT MAX(last_sync_at) FROM subaccounts) as lastSyncAt
    `);

    const result = stmt.get() as {
      totalSubaccounts: number;
      totalNumbers: number;
      ghostAccounts: number;
      activeNumbers: number;
      inactiveNumbers: number;
      lastSyncAt: string | null;
    } | undefined;

    // Return default values if query fails
    return result || {
      totalSubaccounts: 0,
      totalNumbers: 0,
      ghostAccounts: 0,
      activeNumbers: 0,
      inactiveNumbers: 0,
      lastSyncAt: null,
    };
  }

  /**
   * Get detailed aggregate statistics with breakdowns
   */
  public getDetailedAggregateStats() {
    const basic = this.getAggregateStats();

    // Get status breakdown
    const statusStmt = this.db.prepare(`
      SELECT status, COUNT(*) as count
      FROM phone_numbers
      GROUP BY status
    `);
    const statusResults = statusStmt.all() as { status: string; count: number }[];
    const byStatus: Record<string, number> = {};
    statusResults.forEach(row => {
      byStatus[row.status || 'unknown'] = row.count;
    });

    // Get origin breakdown
    const originStmt = this.db.prepare(`
      SELECT origin, COUNT(*) as count
      FROM phone_numbers
      GROUP BY origin
    `);
    const originResults = originStmt.all() as { origin: string; count: number }[];
    const byType: Record<string, number> = {};
    originResults.forEach(row => {
      byType[row.origin || 'unknown'] = row.count;
    });

    // Capabilities are stored as JSON, so we'll parse them
    // For now, return placeholder data
    const bySmsCapable = { yes: 0, no: 0 };
    const byVoiceCapable = { yes: 0, no: 0 };
    const byMmsCapable = { yes: 0, no: 0 };

    // Count capabilities from JSON field
    const capabilitiesStmt = this.db.prepare(`
      SELECT capabilities FROM phone_numbers WHERE capabilities IS NOT NULL
    `);
    const capabilitiesResults = capabilitiesStmt.all() as { capabilities: string }[];

    capabilitiesResults.forEach(row => {
      try {
        const caps = JSON.parse(row.capabilities);
        if (caps.sms) bySmsCapable.yes++; else bySmsCapable.no++;
        if (caps.voice) byVoiceCapable.yes++; else byVoiceCapable.no++;
        if (caps.mms) byMmsCapable.yes++; else byMmsCapable.no++;
      } catch (e) {
        // Skip invalid JSON
      }
    });

    return {
      ...basic,
      byStatus,
      byType,
      bySmsCapable,
      byVoiceCapable,
      byMmsCapable,
    };
  }

  /**
   * Get top subaccounts by number count
   */
  public getTopSubaccounts(limit: number = 10) {
    const stmt = this.db.prepare(`
      SELECT
        sid,
        friendly_name as friendlyName,
        number_count as numberCount
      FROM subaccounts
      ORDER BY number_count DESC
      LIMIT ?
    `);

    return stmt.all(limit) as Array<{
      sid: string;
      friendlyName: string;
      numberCount: number;
    }>;
  }

  /**
   * Rebuild FTS5 index
   */
  public rebuildFTSIndex(): void {
    this.db.prepare("INSERT INTO search_index(search_index) VALUES('rebuild')").run();
    console.log('FTS5 index rebuilt successfully');
  }

  /**
   * Get database instance (for advanced queries)
   */
  public getDb(): Database.Database {
    return this.db;
  }
}

// Singleton instance
let dbInstance: DatabaseService | null = null;

export function getDatabaseService(dbPath?: string): DatabaseService {
  if (!dbInstance) {
    dbInstance = new DatabaseService(dbPath);
  }
  return dbInstance;
}

export function closeDatabaseService(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}
