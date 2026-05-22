import type { PhoneNumberUpdateRequest } from '../types';

/**
 * Validate URL format
 */
export function isValidUrl(url: string): boolean {
  if (!url) return true; // Empty is valid
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Validate phone number update request
 * Returns array of error messages (empty if valid)
 */
export function validatePhoneNumberUpdate(updates: PhoneNumberUpdateRequest): string[] {
  const errors: string[] = [];

  // Validate friendly name length
  if (updates.friendlyName && updates.friendlyName.length > 64) {
    errors.push('Friendly name must be 64 characters or less');
  }

  // Validate URLs
  const urlFields = [
    { key: 'voiceUrl', label: 'Voice URL' },
    { key: 'voiceFallbackUrl', label: 'Voice Fallback URL' },
    { key: 'smsUrl', label: 'SMS URL' },
    { key: 'smsFallbackUrl', label: 'SMS Fallback URL' },
    { key: 'statusCallback', label: 'Status Callback URL' },
  ];

  for (const field of urlFields) {
    const value = updates[field.key as keyof PhoneNumberUpdateRequest];
    if (value && typeof value === 'string' && !isValidUrl(value)) {
      errors.push(`${field.label} must be a valid HTTP or HTTPS URL`);
    }
  }

  // Validate HTTP methods
  const methodFields = [
    { key: 'voiceMethod', label: 'Voice Method' },
    { key: 'voiceFallbackMethod', label: 'Voice Fallback Method' },
    { key: 'smsMethod', label: 'SMS Method' },
    { key: 'smsFallbackMethod', label: 'SMS Fallback Method' },
    { key: 'statusCallbackMethod', label: 'Status Callback Method' },
  ];

  for (const field of methodFields) {
    const value = updates[field.key as keyof PhoneNumberUpdateRequest];
    if (value && value !== 'GET' && value !== 'POST') {
      errors.push(`${field.label} must be GET or POST`);
    }
  }

  return errors;
}
