-- Migration: Add voice and SMS configuration fields to phone_numbers table
-- Version: 002
-- Description: Add columns for voice URL, SMS URL, and their methods/fallbacks

-- Add voice configuration columns
ALTER TABLE phone_numbers ADD COLUMN voice_url TEXT;
ALTER TABLE phone_numbers ADD COLUMN voice_method TEXT DEFAULT 'POST';
ALTER TABLE phone_numbers ADD COLUMN voice_fallback_url TEXT;
ALTER TABLE phone_numbers ADD COLUMN voice_fallback_method TEXT DEFAULT 'POST';

-- Add SMS configuration columns
ALTER TABLE phone_numbers ADD COLUMN sms_url TEXT;
ALTER TABLE phone_numbers ADD COLUMN sms_method TEXT DEFAULT 'POST';
ALTER TABLE phone_numbers ADD COLUMN sms_fallback_url TEXT;
ALTER TABLE phone_numbers ADD COLUMN sms_fallback_method TEXT DEFAULT 'POST';

-- Add status callback columns
ALTER TABLE phone_numbers ADD COLUMN status_callback TEXT;
ALTER TABLE phone_numbers ADD COLUMN status_callback_method TEXT DEFAULT 'POST';

-- Record migration
INSERT INTO schema_version (version, description) VALUES (2, 'Add voice and SMS configuration fields');
