-- Migration 001: Initial Schema with FTS5 Search
-- Created: 2026-04-10
-- Description: Creates all core tables, FTS5 search index, and triggers

-- Enable WAL mode for better concurrent access
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA foreign_keys = ON;

-- ============================================
-- Core Tables
-- ============================================

-- Subaccounts table
CREATE TABLE IF NOT EXISTS subaccounts (
  sid TEXT PRIMARY KEY,
  friendly_name TEXT NOT NULL,
  status TEXT,
  parent_account_sid TEXT,
  number_count INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_sync_at DATETIME
);

-- Phone numbers table
CREATE TABLE IF NOT EXISTS phone_numbers (
  sid TEXT PRIMARY KEY,
  phone_number TEXT NOT NULL,
  phone_number_normalized TEXT NOT NULL,
  friendly_name TEXT,
  subaccount_sid TEXT NOT NULL,
  capabilities TEXT,
  status TEXT DEFAULT 'active',
  address_requirements TEXT,
  beta BOOLEAN DEFAULT 0,
  origin TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (subaccount_sid) REFERENCES subaccounts(sid) ON DELETE CASCADE
);

-- Sync metadata table
CREATE TABLE IF NOT EXISTS sync_metadata (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sync_type TEXT NOT NULL,
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME,
  status TEXT DEFAULT 'running',
  total_subaccounts INTEGER DEFAULT 0,
  processed_subaccounts INTEGER DEFAULT 0,
  total_numbers INTEGER DEFAULT 0,
  processed_numbers INTEGER DEFAULT 0,
  errors TEXT,
  checkpoint_sid TEXT
);

-- Encrypted credentials table
CREATE TABLE IF NOT EXISTS credentials (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  account_sid_encrypted TEXT NOT NULL,
  auth_token_encrypted TEXT NOT NULL,
  iv TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  storage_mode TEXT DEFAULT 'session',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- Indexes for Performance
-- ============================================

CREATE INDEX IF NOT EXISTS idx_phone_numbers_subaccount
  ON phone_numbers(subaccount_sid);

CREATE INDEX IF NOT EXISTS idx_phone_numbers_status
  ON phone_numbers(status);

CREATE INDEX IF NOT EXISTS idx_phone_numbers_normalized
  ON phone_numbers(phone_number_normalized);

CREATE INDEX IF NOT EXISTS idx_subaccounts_number_count
  ON subaccounts(number_count);

CREATE INDEX IF NOT EXISTS idx_subaccounts_last_sync
  ON subaccounts(last_sync_at);

CREATE INDEX IF NOT EXISTS idx_sync_metadata_status
  ON sync_metadata(status);

-- ============================================
-- FTS5 Virtual Table for Search
-- ============================================

CREATE VIRTUAL TABLE IF NOT EXISTS search_index USING fts5(
  phone_number,
  phone_number_normalized,
  phone_friendly_name,
  subaccount_friendly_name,
  phone_sid UNINDEXED,
  tokenize = 'porter unicode61'
);

-- ============================================
-- Triggers for Automatic Index Maintenance
-- ============================================

-- Trigger: Insert phone number into search index
CREATE TRIGGER IF NOT EXISTS phone_numbers_ai
AFTER INSERT ON phone_numbers
BEGIN
  INSERT INTO search_index(
    phone_number,
    phone_number_normalized,
    phone_friendly_name,
    subaccount_friendly_name,
    phone_sid
  )
  SELECT
    NEW.phone_number,
    NEW.phone_number_normalized,
    NEW.friendly_name,
    s.friendly_name,
    NEW.sid
  FROM subaccounts s
  WHERE s.sid = NEW.subaccount_sid;

  -- Update subaccount number count
  UPDATE subaccounts
  SET number_count = number_count + 1,
      updated_at = CURRENT_TIMESTAMP
  WHERE sid = NEW.subaccount_sid;
END;

-- Trigger: Update phone number in search index
CREATE TRIGGER IF NOT EXISTS phone_numbers_au
AFTER UPDATE ON phone_numbers
BEGIN
  UPDATE search_index
  SET
    phone_number = NEW.phone_number,
    phone_number_normalized = NEW.phone_number_normalized,
    phone_friendly_name = NEW.friendly_name
  WHERE phone_sid = NEW.sid;

  UPDATE phone_numbers
  SET updated_at = CURRENT_TIMESTAMP
  WHERE sid = NEW.sid;
END;

-- Trigger: Remove phone number from search index
CREATE TRIGGER IF NOT EXISTS phone_numbers_ad
AFTER DELETE ON phone_numbers
BEGIN
  DELETE FROM search_index
  WHERE phone_sid = OLD.sid;

  -- Update subaccount number count
  UPDATE subaccounts
  SET number_count = number_count - 1,
      updated_at = CURRENT_TIMESTAMP
  WHERE sid = OLD.subaccount_sid;
END;

-- Trigger: Update subaccount name in search index
CREATE TRIGGER IF NOT EXISTS subaccounts_au
AFTER UPDATE OF friendly_name ON subaccounts
BEGIN
  UPDATE search_index
  SET subaccount_friendly_name = NEW.friendly_name
  WHERE phone_sid IN (
    SELECT sid FROM phone_numbers WHERE subaccount_sid = NEW.sid
  );

  UPDATE subaccounts
  SET updated_at = CURRENT_TIMESTAMP
  WHERE sid = NEW.sid;
END;

-- ============================================
-- Schema Version Tracking
-- ============================================

CREATE TABLE IF NOT EXISTS schema_version (
  version INTEGER PRIMARY KEY,
  applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  description TEXT
);

INSERT OR IGNORE INTO schema_version (version, description) VALUES (1, 'Initial schema with FTS5 search');
