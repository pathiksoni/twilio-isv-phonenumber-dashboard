import * as cron from 'node-cron';
import { getSyncService } from './sync';
import type { SyncMode } from './sync';

interface ScheduledSync {
  id: string;
  name: string;
  schedule: string;
  mode: SyncMode;
  enabled: boolean;
  task?: ReturnType<typeof cron.schedule>;
}

export class CronScheduler {
  private scheduledSyncs: Map<string, ScheduledSync> = new Map();
  private syncService = getSyncService();

  /**
   * Add a scheduled sync job
   */
  public addScheduledSync(
    id: string,
    name: string,
    schedule: string,
    mode: SyncMode,
    enabled: boolean = true
  ): void {
    // Validate cron expression
    if (!cron.validate(schedule)) {
      throw new Error(`Invalid cron expression: ${schedule}`);
    }

    // Stop existing task if it exists
    this.removeScheduledSync(id);

    const scheduledSync: ScheduledSync = {
      id,
      name,
      schedule,
      mode,
      enabled,
    };

    if (enabled) {
      scheduledSync.task = cron.schedule(schedule, async () => {
        console.log(`[Cron] Starting scheduled ${mode} sync: ${name}`);
        try {
          // Check if sync is already running
          if (this.syncService.isSyncRunning()) {
            console.log(`[Cron] Skipping ${name} - sync already in progress`);
            return;
          }

          await this.syncService.startSync(mode);
          console.log(`[Cron] Completed scheduled ${mode} sync: ${name}`);
        } catch (error) {
          console.error(`[Cron] Error in scheduled sync ${name}:`, error);
        }
      });

      console.log(`[Cron] Scheduled ${mode} sync: ${name} (${schedule})`);
    }

    this.scheduledSyncs.set(id, scheduledSync);
  }

  /**
   * Remove a scheduled sync job
   */
  public removeScheduledSync(id: string): boolean {
    const scheduledSync = this.scheduledSyncs.get(id);
    if (!scheduledSync) {
      return false;
    }

    if (scheduledSync.task) {
      scheduledSync.task.stop();
    }

    this.scheduledSyncs.delete(id);
    console.log(`[Cron] Removed scheduled sync: ${scheduledSync.name}`);
    return true;
  }

  /**
   * Enable a scheduled sync
   */
  public enableScheduledSync(id: string): boolean {
    const scheduledSync = this.scheduledSyncs.get(id);
    if (!scheduledSync) {
      return false;
    }

    if (scheduledSync.enabled) {
      return true; // Already enabled
    }

    // Recreate the cron task
    this.addScheduledSync(
      scheduledSync.id,
      scheduledSync.name,
      scheduledSync.schedule,
      scheduledSync.mode,
      true
    );

    return true;
  }

  /**
   * Disable a scheduled sync
   */
  public disableScheduledSync(id: string): boolean {
    const scheduledSync = this.scheduledSyncs.get(id);
    if (!scheduledSync) {
      return false;
    }

    if (scheduledSync.task) {
      scheduledSync.task.stop();
      scheduledSync.task = undefined;
    }

    scheduledSync.enabled = false;
    console.log(`[Cron] Disabled scheduled sync: ${scheduledSync.name}`);
    return true;
  }

  /**
   * Get all scheduled syncs
   */
  public getScheduledSyncs(): ScheduledSync[] {
    return Array.from(this.scheduledSyncs.values()).map((sync) => ({
      id: sync.id,
      name: sync.name,
      schedule: sync.schedule,
      mode: sync.mode,
      enabled: sync.enabled,
    }));
  }

  /**
   * Get a specific scheduled sync
   */
  public getScheduledSync(id: string): ScheduledSync | undefined {
    const sync = this.scheduledSyncs.get(id);
    if (!sync) {
      return undefined;
    }

    return {
      id: sync.id,
      name: sync.name,
      schedule: sync.schedule,
      mode: sync.mode,
      enabled: sync.enabled,
    };
  }

  /**
   * Stop all scheduled tasks
   */
  public stopAll(): void {
    for (const [, scheduledSync] of this.scheduledSyncs) {
      if (scheduledSync.task) {
        scheduledSync.task.stop();
      }
    }
    console.log('[Cron] Stopped all scheduled syncs');
  }

  /**
   * Load default scheduled syncs from environment variables
   */
  public loadDefaultSchedules(): void {
    // Daily delta sync at 2:00 AM
    const dailyEnabled = process.env.CRON_DAILY_SYNC_ENABLED === 'true';
    const dailySchedule = process.env.CRON_DAILY_SYNC_SCHEDULE || '0 2 * * *';
    const dailyMode = (process.env.CRON_DAILY_SYNC_MODE as SyncMode) || 'delta';

    if (dailyEnabled) {
      this.addScheduledSync(
        'daily-sync',
        'Daily Sync',
        dailySchedule,
        dailyMode,
        true
      );
    }

    // Weekly deep sync on Sunday at 3:00 AM
    const weeklyEnabled = process.env.CRON_WEEKLY_SYNC_ENABLED === 'true';
    const weeklySchedule = process.env.CRON_WEEKLY_SYNC_SCHEDULE || '0 3 * * 0';
    const weeklyMode = (process.env.CRON_WEEKLY_SYNC_MODE as SyncMode) || 'deep';

    if (weeklyEnabled) {
      this.addScheduledSync(
        'weekly-sync',
        'Weekly Deep Sync',
        weeklySchedule,
        weeklyMode,
        true
      );
    }

    // Hourly delta sync during business hours (9 AM - 5 PM, Mon-Fri)
    const hourlyEnabled = process.env.CRON_HOURLY_SYNC_ENABLED === 'true';
    const hourlySchedule = process.env.CRON_HOURLY_SYNC_SCHEDULE || '0 9-17 * * 1-5';
    const hourlyMode = (process.env.CRON_HOURLY_SYNC_MODE as SyncMode) || 'delta';

    if (hourlyEnabled) {
      this.addScheduledSync(
        'hourly-sync',
        'Hourly Business Hours Sync',
        hourlySchedule,
        hourlyMode,
        true
      );
    }

    const enabledCount = this.scheduledSyncs.size;
    if (enabledCount > 0) {
      console.log(`[Cron] Loaded ${enabledCount} scheduled sync(s) from environment`);
    }
  }
}

// Singleton instance
let cronSchedulerInstance: CronScheduler | null = null;

export function getCronScheduler(): CronScheduler {
  if (!cronSchedulerInstance) {
    cronSchedulerInstance = new CronScheduler();
  }
  return cronSchedulerInstance;
}
