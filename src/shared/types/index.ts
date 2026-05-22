// Shared TypeScript types for the Twilio Number Explorer

export interface Subaccount {
  sid: string;
  friendlyName: string;
  status: string;
  parentAccountSid?: string;
  numberCount: number;
  createdAt: string;
  updatedAt: string;
  lastSyncAt?: string;
}

export interface PhoneNumber {
  sid: string;
  phoneNumber: string;
  phoneNumberNormalized: string;
  friendlyName?: string;
  subaccountSid: string;
  capabilities: PhoneCapabilities;
  status: 'active' | 'inactive';
  addressRequirements?: string;
  beta: boolean;
  origin?: string;
  voiceUrl?: string;
  voiceMethod?: 'GET' | 'POST';
  voiceFallbackUrl?: string;
  voiceFallbackMethod?: 'GET' | 'POST';
  smsUrl?: string;
  smsMethod?: 'GET' | 'POST';
  smsFallbackUrl?: string;
  smsFallbackMethod?: 'GET' | 'POST';
  statusCallback?: string;
  statusCallbackMethod?: 'GET' | 'POST';
  createdAt: string;
  updatedAt: string;
}

export interface PhoneCapabilities {
  voice: boolean;
  sms: boolean;
  mms: boolean;
  fax: boolean;
}

export interface PhoneNumberWithSubaccount extends PhoneNumber {
  subaccountName: string;
}

export interface PhoneNumberUpdateRequest {
  friendlyName?: string;
  voiceUrl?: string;
  voiceMethod?: 'GET' | 'POST';
  voiceFallbackUrl?: string;
  voiceFallbackMethod?: 'GET' | 'POST';
  smsUrl?: string;
  smsMethod?: 'GET' | 'POST';
  smsFallbackUrl?: string;
  smsFallbackMethod?: 'GET' | 'POST';
  statusCallback?: string;
  statusCallbackMethod?: 'GET' | 'POST';
}

export interface SyncMetadata {
  id: number;
  syncType: 'shallow' | 'deep' | 'delta';
  startedAt: string;
  completedAt?: string;
  status: 'running' | 'completed' | 'failed' | 'interrupted';
  totalSubaccounts: number;
  processedSubaccounts: number;
  totalNumbers: number;
  processedNumbers: number;
  errors?: string;
  checkpointSid?: string;
}

export interface EncryptedCredentials {
  id: number;
  accountSidEncrypted: string;
  authTokenEncrypted: string;
  iv: string;
  authTag: string;
  storageMode: 'session' | 'encrypted';
  createdAt: string;
  updatedAt: string;
}

export interface TwilioCredentials {
  accountSid: string;
  authToken: string;
}

export type SearchType = 'all' | 'phone' | 'phone_name' | 'subaccount_name';

export interface SearchParams {
  query: string;
  searchType?: SearchType;
  status?: 'active' | 'inactive';
  capabilities?: 'voice' | 'sms' | 'mms' | 'fax';
  subaccount?: string;
  limit?: number;
  offset?: number;
}

export interface SearchResult {
  data: PhoneNumberWithSubaccount[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

export interface SyncProgress {
  type: 'progress' | 'error' | 'complete';
  data: SyncProgressData | SyncErrorData | SyncCompleteData;
}

export interface SyncProgressData {
  phase: 'shallow' | 'deep';
  progress: number;
  currentSid?: string;
  currentName?: string;
  stats: {
    subaccounts: { total: number; processed: number };
    numbers: { total: number; processed: number };
    ghosts: number;
  };
}

export interface SyncErrorData {
  message: string;
  retryIn?: number;
}

export interface SyncCompleteData {
  duration: number;
  totalSubaccounts: number;
  totalNumbers: number;
  ghostsFound: number;
}

export interface AggregateStats {
  totalSubaccounts: number;
  totalNumbers: number;
  ghostAccounts: number;
  activeNumbers: number;
  inactiveNumbers: number;
  lastSyncAt?: string;
}

export interface TopSubaccount {
  sid: string;
  friendlyName: string;
  numberCount: number;
}

export interface HealthCheckResponse {
  status: 'ok' | 'error';
  timestamp: string;
  database: 'connected' | 'disconnected';
  version: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    code?: string;
  };
}
