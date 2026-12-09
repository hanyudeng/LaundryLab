-- Incremental migration for the current 16-table LaundryLab schema.
-- The migration runner checks the existing schema and makes a backup first.
CREATE TABLE IF NOT EXISTS login_attempt (
  attempt_key CHAR(64) PRIMARY KEY,
  failed_count INT UNSIGNED NOT NULL,
  window_started_at DATETIME(3) NOT NULL,
  blocked_until DATETIME(3) NULL
);
