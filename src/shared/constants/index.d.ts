export declare const DEFAULT_CONFIG: {
    readonly PORT: 3000;
    readonly DB_PATH: "./data/twilio-explorer.db";
    readonly SYNC_CONCURRENCY: 5;
    readonly SYNC_BATCH_SIZE: 250;
    readonly SYNC_RETRY_ATTEMPTS: 3;
    readonly SYNC_REQUEST_DELAY_MS: 100;
    readonly CACHE_TTL_AGGREGATES: 300000;
    readonly CACHE_TTL_SUBACCOUNTS: 600000;
    readonly CACHE_TTL_SEARCH: 120000;
    readonly RATE_LIMIT_WINDOW_MS: 900000;
    readonly RATE_LIMIT_MAX: 100;
    readonly DEFAULT_SEARCH_LIMIT: 50;
    readonly MAX_SEARCH_LIMIT: 500;
    readonly MAX_EXPORT_SIZE: 10000;
};
export declare const SYNC_STATUS: {
    readonly RUNNING: "running";
    readonly COMPLETED: "completed";
    readonly FAILED: "failed";
    readonly INTERRUPTED: "interrupted";
};
export declare const SYNC_TYPE: {
    readonly SHALLOW: "shallow";
    readonly DEEP: "deep";
    readonly DELTA: "delta";
};
export declare const PHONE_STATUS: {
    readonly ACTIVE: "active";
    readonly INACTIVE: "inactive";
};
export declare const STORAGE_MODE: {
    readonly SESSION: "session";
    readonly ENCRYPTED: "encrypted";
};
export declare const LOG_LEVEL: {
    readonly ERROR: "error";
    readonly WARN: "warn";
    readonly INFO: "info";
    readonly DEBUG: "debug";
};
export declare const HTTP_STATUS: {
    readonly OK: 200;
    readonly CREATED: 201;
    readonly BAD_REQUEST: 400;
    readonly UNAUTHORIZED: 401;
    readonly FORBIDDEN: 403;
    readonly NOT_FOUND: 404;
    readonly CONFLICT: 409;
    readonly INTERNAL_SERVER_ERROR: 500;
    readonly SERVICE_UNAVAILABLE: 503;
};
export declare const ERROR_CODES: {
    readonly DATABASE_ERROR: "DATABASE_ERROR";
    readonly TWILIO_API_ERROR: "TWILIO_API_ERROR";
    readonly AUTHENTICATION_ERROR: "AUTHENTICATION_ERROR";
    readonly VALIDATION_ERROR: "VALIDATION_ERROR";
    readonly SYNC_IN_PROGRESS: "SYNC_IN_PROGRESS";
    readonly NOT_FOUND: "NOT_FOUND";
    readonly RATE_LIMIT_EXCEEDED: "RATE_LIMIT_EXCEEDED";
};
export declare const SSE_EVENT_TYPES: {
    readonly PROGRESS: "progress";
    readonly ERROR: "error";
    readonly COMPLETE: "complete";
    readonly HEARTBEAT: "heartbeat";
};
//# sourceMappingURL=index.d.ts.map