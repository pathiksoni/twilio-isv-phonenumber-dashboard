"use strict";
// Shared constants for the Twilio Number Explorer
Object.defineProperty(exports, "__esModule", { value: true });
exports.SSE_EVENT_TYPES = exports.ERROR_CODES = exports.HTTP_STATUS = exports.LOG_LEVEL = exports.STORAGE_MODE = exports.PHONE_STATUS = exports.SYNC_TYPE = exports.SYNC_STATUS = exports.DEFAULT_CONFIG = void 0;
exports.DEFAULT_CONFIG = {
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
};
exports.SYNC_STATUS = {
    RUNNING: 'running',
    COMPLETED: 'completed',
    FAILED: 'failed',
    INTERRUPTED: 'interrupted',
};
exports.SYNC_TYPE = {
    SHALLOW: 'shallow',
    DEEP: 'deep',
    DELTA: 'delta',
};
exports.PHONE_STATUS = {
    ACTIVE: 'active',
    INACTIVE: 'inactive',
};
exports.STORAGE_MODE = {
    SESSION: 'session',
    ENCRYPTED: 'encrypted',
};
exports.LOG_LEVEL = {
    ERROR: 'error',
    WARN: 'warn',
    INFO: 'info',
    DEBUG: 'debug',
};
exports.HTTP_STATUS = {
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    CONFLICT: 409,
    INTERNAL_SERVER_ERROR: 500,
    SERVICE_UNAVAILABLE: 503,
};
exports.ERROR_CODES = {
    DATABASE_ERROR: 'DATABASE_ERROR',
    TWILIO_API_ERROR: 'TWILIO_API_ERROR',
    AUTHENTICATION_ERROR: 'AUTHENTICATION_ERROR',
    VALIDATION_ERROR: 'VALIDATION_ERROR',
    SYNC_IN_PROGRESS: 'SYNC_IN_PROGRESS',
    NOT_FOUND: 'NOT_FOUND',
    RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
};
exports.SSE_EVENT_TYPES = {
    PROGRESS: 'progress',
    ERROR: 'error',
    COMPLETE: 'complete',
    HEARTBEAT: 'heartbeat',
};
//# sourceMappingURL=index.js.map