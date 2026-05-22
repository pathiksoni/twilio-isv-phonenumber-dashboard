import pLimit from 'p-limit';
import { getTwilioClient } from './twilio-client';
import { getDatabaseService } from './database';
import { DEFAULT_CONFIG, SYNC_STATUS } from '../../shared/constants';
import type {
  SyncProgress,
  SyncProgressData,
  SyncErrorData,
  SyncCompleteData,
  TwilioCredentials,
} from '../../shared/types';
import { EventEmitter } from 'events';

export type SyncMode = 'shallow' | 'deep' | 'delta';

export interface SyncOptions {
  concurrency?: number;
  batchSize?: number;
  onProgress?: (progress: SyncProgress) => void;
}

export class SyncService extends EventEmitter {
  private twilioClient = getTwilioClient();
  private db = getDatabaseService();
  private isRunning = false;
  private shouldStop = false;
  private currentSyncId: number | null = null;

  /**
   * Start sync operation
   */
  public async startSync(
    mode: SyncMode,
    credentials?: TwilioCredentials,
    options: SyncOptions = {}
  ): Promise<number> {
    // Check if sync is already running
    if (this.isRunning) {
      throw new Error('Sync is already running');
    }

    // Initialize Twilio client
    await this.twilioClient.initialize(credentials);

    // Reset stop flag
    this.shouldStop = false;
    this.isRunning = true;

    // Create sync metadata record
    this.currentSyncId = this.db.createSyncMetadata(mode);

    const concurrency = options.concurrency || DEFAULT_CONFIG.SYNC_CONCURRENCY;
    const batchSize = options.batchSize || DEFAULT_CONFIG.SYNC_BATCH_SIZE;

    console.log(`Starting ${mode} sync (ID: ${this.currentSyncId})`);
    console.log(`Concurrency: ${concurrency}, Batch size: ${batchSize}`);

    // Run sync in background
    this.runSync(mode, this.currentSyncId, concurrency, batchSize, options).catch((error) => {
      console.error('Sync failed:', error);
      this.handleSyncError(this.currentSyncId!, error);
    });

    return this.currentSyncId;
  }

  /**
   * Stop current sync gracefully
   */
  public async stopSync(): Promise<void> {
    if (!this.isRunning) {
      throw new Error('No sync is currently running');
    }

    console.log('Stopping sync gracefully...');
    this.shouldStop = true;

    // Wait for sync to finish current operation
    await this.waitForStop();
  }

  /**
   * Check if sync is running
   */
  public isSyncRunning(): boolean {
    return this.isRunning;
  }

  /**
   * Get current sync ID
   */
  public getCurrentSyncId(): number | null {
    return this.currentSyncId;
  }

  /**
   * Main sync execution logic
   */
  private async runSync(
    mode: SyncMode,
    syncId: number,
    concurrency: number,
    batchSize: number,
    options: SyncOptions
  ): Promise<void> {
    const startTime = Date.now();

    try {
      switch (mode) {
        case 'shallow':
          await this.runShallowSync(syncId, options);
          break;
        case 'deep':
          await this.runDeepSync(syncId, concurrency, batchSize, options);
          break;
        case 'delta':
          await this.runDeltaSync(syncId, concurrency, batchSize, options);
          break;
      }

      // Mark as completed
      const duration = Date.now() - startTime;
      this.db.updateSyncMetadata(syncId, {
        status: SYNC_STATUS.COMPLETED,
        completedAt: new Date().toISOString(),
      });

      // Get final stats
      const stats = this.db.getAggregateStats();

      // Emit completion event
      const completeData: SyncCompleteData = {
        duration,
        totalSubaccounts: stats.totalSubaccounts,
        totalNumbers: stats.totalNumbers,
        ghostsFound: stats.ghostAccounts,
      };

      this.emit('complete', { type: 'complete', data: completeData });
      if (options.onProgress) {
        options.onProgress({ type: 'complete', data: completeData });
      }

      console.log(`Sync completed in ${(duration / 1000).toFixed(2)}s`);
    } catch (error) {
      console.error('Sync error:', error);
      this.handleSyncError(syncId, error);
      throw error;
    } finally {
      this.isRunning = false;
      this.currentSyncId = null;
    }
  }

  /**
   * Shallow sync: Fetch subaccounts only
   */
  private async runShallowSync(syncId: number, options: SyncOptions): Promise<void> {
    console.log('Running shallow sync...');

    // Fetch all subaccounts
    const subaccounts = await this.twilioClient.fetchSubaccounts();

    // Update sync metadata
    this.db.updateSyncMetadata(syncId, {
      totalSubaccounts: subaccounts.length,
    });

    // Emit progress
    this.emitProgress({
      phase: 'shallow',
      progress: 50,
      stats: {
        subaccounts: { total: subaccounts.length, processed: 0 },
        numbers: { total: 0, processed: 0 },
        ghosts: 0,
      },
    }, options);

    // Save subaccounts to database
    const dbSubaccounts = subaccounts.map((sa) => ({
      sid: sa.sid,
      friendlyName: sa.friendlyName,
      status: sa.status,
      parentAccountSid: undefined,
      numberCount: 0,
      lastSyncAt: new Date().toISOString(),
    }));

    this.db.upsertSubaccounts(dbSubaccounts);

    // Update progress
    this.db.updateSyncMetadata(syncId, {
      processedSubaccounts: subaccounts.length,
    });

    this.emitProgress({
      phase: 'shallow',
      progress: 100,
      stats: {
        subaccounts: { total: subaccounts.length, processed: subaccounts.length },
        numbers: { total: 0, processed: 0 },
        ghosts: this.db.getGhostSubaccounts().length,
      },
    }, options);
  }

  /**
   * Deep sync: Fetch all subaccounts and phone numbers
   */
  private async runDeepSync(
    syncId: number,
    concurrency: number,
    batchSize: number,
    options: SyncOptions
  ): Promise<void> {
    console.log('Running deep sync...');

    // First, run shallow sync
    await this.runShallowSync(syncId, options);

    if (this.shouldStop) {
      this.handleInterrupted(syncId);
      return;
    }

    // Get all subaccounts from database
    const subaccounts = this.db.getAllSubaccounts();

    // Update total counts
    this.db.updateSyncMetadata(syncId, {
      totalSubaccounts: subaccounts.length,
    });

    // Create rate limiter
    const limit = pLimit(concurrency);
    let processedSubaccounts = 0;
    let totalNumbers = 0;
    let processedNumbers = 0;

    // Process subaccounts in parallel (with concurrency limit)
    const tasks = subaccounts.map((subaccount, index) =>
      limit(async () => {
        if (this.shouldStop) {
          return;
        }

        try {
          console.log(`[${index + 1}/${subaccounts.length}] Fetching numbers for: ${subaccount.friendlyName}`);

          // Fetch phone numbers for this subaccount
          const phoneNumbers = await this.twilioClient.fetchPhoneNumbers(subaccount.sid);

          // Save phone numbers in batches
          if (phoneNumbers.length > 0) {
            const dbPhoneNumbers = phoneNumbers.map((pn) => ({
              sid: pn.sid,
              phoneNumber: pn.phoneNumber,
              friendlyName: pn.friendlyName || undefined,
              subaccountSid: pn.accountSid,
              capabilities: pn.capabilities,
              status: (pn.status || 'active') as 'active' | 'inactive',
              addressRequirements: pn.addressRequirements,
              beta: pn.beta || false,
              origin: pn.origin,
            }));

            // Insert in batches
            for (let i = 0; i < dbPhoneNumbers.length; i += batchSize) {
              const batch = dbPhoneNumbers.slice(i, i + batchSize);
              this.db.upsertPhoneNumbers(batch);
              processedNumbers += batch.length;
            }
          }

          totalNumbers += phoneNumbers.length;
          processedSubaccounts++;

          // Update progress
          this.db.updateSyncMetadata(syncId, {
            processedSubaccounts,
            totalNumbers,
            processedNumbers,
            checkpointSid: subaccount.sid,
          });

          // Emit progress
          const progress = Math.round((processedSubaccounts / subaccounts.length) * 100);
          this.emitProgress({
            phase: 'deep',
            progress,
            currentSid: subaccount.sid,
            currentName: subaccount.friendlyName,
            stats: {
              subaccounts: { total: subaccounts.length, processed: processedSubaccounts },
              numbers: { total: totalNumbers, processed: processedNumbers },
              ghosts: this.db.getGhostSubaccounts().length,
            },
          }, options);

          // Small delay to avoid overwhelming the API
          await this.delay(DEFAULT_CONFIG.SYNC_REQUEST_DELAY_MS);
        } catch (error) {
          console.error(`Error fetching numbers for ${subaccount.friendlyName}:`, error);
          // Continue with other subaccounts
        }
      })
    );

    // Wait for all tasks to complete
    await Promise.all(tasks);

    if (this.shouldStop) {
      this.handleInterrupted(syncId);
    }
  }

  /**
   * Delta sync: Fetch only updated records since last sync
   */
  private async runDeltaSync(
    syncId: number,
    concurrency: number,
    batchSize: number,
    options: SyncOptions
  ): Promise<void> {
    console.log('Running delta sync...');

    // Get last sync timestamp
    const lastSync = this.db.getLatestSync();
    if (!lastSync || !lastSync.completedAt) {
      console.log('No previous sync found, running full deep sync instead');
      return this.runDeepSync(syncId, concurrency, batchSize, options);
    }

    const since = new Date(lastSync.completedAt);
    console.log(`Fetching changes since: ${since.toISOString()}`);

    // For simplicity, we'll do a shallow sync first to update subaccount list
    await this.runShallowSync(syncId, options);

    if (this.shouldStop) {
      this.handleInterrupted(syncId);
      return;
    }

    // Then fetch updated phone numbers
    const subaccounts = this.db.getAllSubaccounts();
    const limit = pLimit(concurrency);
    let processedSubaccounts = 0;
    let totalUpdated = 0;

    const tasks = subaccounts.map((subaccount) =>
      limit(async () => {
        if (this.shouldStop) {
          return;
        }

        try {
          const updatedNumbers = await this.twilioClient.fetchPhoneNumbersSince(
            subaccount.sid,
            since
          );

          if (updatedNumbers.length > 0) {
            const dbPhoneNumbers = updatedNumbers.map((pn) => ({
              sid: pn.sid,
              phoneNumber: pn.phoneNumber,
              friendlyName: pn.friendlyName || undefined,
              subaccountSid: pn.accountSid,
              capabilities: pn.capabilities,
              status: (pn.status || 'active') as 'active' | 'inactive',
              addressRequirements: pn.addressRequirements,
              beta: pn.beta || false,
              origin: pn.origin,
            }));

            this.db.upsertPhoneNumbers(dbPhoneNumbers);
            totalUpdated += updatedNumbers.length;
          }

          processedSubaccounts++;

          // Emit progress
          const progress = Math.round((processedSubaccounts / subaccounts.length) * 100);
          this.emitProgress({
            phase: 'deep',
            progress,
            currentSid: subaccount.sid,
            currentName: subaccount.friendlyName,
            stats: {
              subaccounts: { total: subaccounts.length, processed: processedSubaccounts },
              numbers: { total: totalUpdated, processed: totalUpdated },
              ghosts: this.db.getGhostSubaccounts().length,
            },
          }, options);

          await this.delay(DEFAULT_CONFIG.SYNC_REQUEST_DELAY_MS);
        } catch (error) {
          console.error(`Error fetching updated numbers for ${subaccount.friendlyName}:`, error);
        }
      })
    );

    await Promise.all(tasks);

    if (this.shouldStop) {
      this.handleInterrupted(syncId);
    }

    console.log(`Delta sync completed. Updated ${totalUpdated} phone numbers.`);
  }

  /**
   * Emit progress event
   */
  private emitProgress(data: SyncProgressData, options: SyncOptions): void {
    const progress: SyncProgress = { type: 'progress', data };
    this.emit('progress', progress);
    if (options.onProgress) {
      options.onProgress(progress);
    }
  }

  /**
   * Handle sync error
   */
  private handleSyncError(syncId: number, error: any): void {
    const errorMessage = error instanceof Error ? error.message : String(error);

    this.db.updateSyncMetadata(syncId, {
      status: SYNC_STATUS.FAILED,
      completedAt: new Date().toISOString(),
      errors: JSON.stringify([{ message: errorMessage, timestamp: new Date().toISOString() }]),
    });

    const errorData: SyncErrorData = {
      message: errorMessage,
    };

    this.emit('error', { type: 'error', data: errorData });
  }

  /**
   * Handle interrupted sync
   */
  private handleInterrupted(syncId: number): void {
    this.db.updateSyncMetadata(syncId, {
      status: SYNC_STATUS.INTERRUPTED,
      completedAt: new Date().toISOString(),
    });

    console.log('Sync interrupted by user');
  }

  /**
   * Wait for sync to stop
   */
  private async waitForStop(timeout = 30000): Promise<void> {
    const start = Date.now();
    while (this.isRunning && Date.now() - start < timeout) {
      await this.delay(100);
    }
  }

  /**
   * Delay helper
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Singleton instance
let syncServiceInstance: SyncService | null = null;

export function getSyncService(): SyncService {
  if (!syncServiceInstance) {
    syncServiceInstance = new SyncService();
  }
  return syncServiceInstance;
}
