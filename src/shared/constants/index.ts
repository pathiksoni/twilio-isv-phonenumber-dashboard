// Shared constants for the Twilio Number Explorer

export const DEFAULT_CONFIG = {
  PORT: 3000,
  DB_PATH: './data/twilio-explorer.db',

  // Sync configuration
  SYNC_CONCURRENCY: 5,
  SYNC_BATCH_SIZE: 250,
  SYNC_RETRY_ATTEMPTS: 3,
  SYNC_REQUEST_DELAY_MS: 100,

  // Cache configuration
  CACHE_TTL_AGGREGATES: 300000, // 5 minutes
  CACHE_TTL_SUBACCOUNTS: 600000, // 10 minutes
  CACHE_TTL_SEARCH: 120000, // 2 minutes

  // API configuration
  RATE_LIMIT_WINDOW_MS: 900000, // 15 minutes
  RATE_LIMIT_MAX: 100,

  // Search configuration
  DEFAULT_SEARCH_LIMIT: 50,
  MAX_SEARCH_LIMIT: 500,

  // Export configuration
  MAX_EXPORT_SIZE: 10000,
} as const;

export const SYNC_STATUS = {
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed',
  INTERRUPTED: 'interrupted',
} as const;

export const SYNC_TYPE = {
  SHALLOW: 'shallow',
  DEEP: 'deep',
  DELTA: 'delta',
} as const;

export const PHONE_STATUS = {
  ACTIVE: 'active',
  INACTIVE: 'inactive',
} as const;

export const STORAGE_MODE = {
  SESSION: 'session',
  ENCRYPTED: 'encrypted',
} as const;

export const LOG_LEVEL = {
  ERROR: 'error',
  WARN: 'warn',
  INFO: 'info',
  DEBUG: 'debug',
} as const;

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

export const ERROR_CODES = {
  DATABASE_ERROR: 'DATABASE_ERROR',
  TWILIO_API_ERROR: 'TWILIO_API_ERROR',
  AUTHENTICATION_ERROR: 'AUTHENTICATION_ERROR',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  SYNC_IN_PROGRESS: 'SYNC_IN_PROGRESS',
  NOT_FOUND: 'NOT_FOUND',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
} as const;

export const SSE_EVENT_TYPES = {
  PROGRESS: 'progress',
  ERROR: 'error',
  COMPLETE: 'complete',
  HEARTBEAT: 'heartbeat',
} as const;
