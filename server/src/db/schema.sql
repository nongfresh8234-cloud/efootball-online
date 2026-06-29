-- eFootball Center Database Schema
-- SQLite (better-sqlite3)

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  avatar_url TEXT,
  phone TEXT,
  google_id TEXT UNIQUE,
  auth_provider TEXT DEFAULT 'password' CHECK(auth_provider IN ('password', 'google')),
  credits INTEGER DEFAULT 0,
  role TEXT DEFAULT 'user' CHECK(role IN ('user', 'admin')),
  is_online INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- Credit transactions
CREATE TABLE IF NOT EXISTS credit_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('topup', 'withdraw', 'escrow_lock', 'escrow_release', 'payout', 'refund')),
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reference_code TEXT,
  slip_url TEXT,
  status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected', 'completed')),
  note TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Betting rooms
CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_code TEXT UNIQUE NOT NULL,
  creator_id INTEGER NOT NULL,
  opponent_id INTEGER,
  mode TEXT NOT NULL CHECK(mode IN ('1v1', '2v2', '3v3')),
  match_type TEXT NOT NULL CHECK(match_type IN ('Rank Match', 'Friendly', 'Event Match', 'Online Match')),
  credit_amount INTEGER NOT NULL,
  room_name TEXT,
  rules TEXT,
  time_limit INTEGER DEFAULT 15,
  result_method TEXT DEFAULT 'screenshot',
  allow_self_resolve INTEGER DEFAULT 1,
  status TEXT DEFAULT 'waiting' CHECK(status IN ('waiting', 'ready', 'playing', 'confirming', 'completed', 'disputed', 'cancelled', 'expired')),
  winner_id INTEGER,
  creator_result TEXT CHECK(creator_result IN ('win', 'lose', NULL)),
  opponent_result TEXT CHECK(opponent_result IN ('win', 'lose', NULL)),
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  expires_at TEXT,
  FOREIGN KEY (creator_id) REFERENCES users(id),
  FOREIGN KEY (opponent_id) REFERENCES users(id),
  FOREIGN KEY (winner_id) REFERENCES users(id)
);

-- Room chat messages
CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id INTEGER NOT NULL,
  user_id INTEGER,
  message TEXT NOT NULL,
  type TEXT DEFAULT 'text' CHECK(type IN ('text', 'system', 'image')),
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (room_id) REFERENCES rooms(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Evidence/proof uploads
CREATE TABLE IF NOT EXISTS evidence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT CHECK(file_type IN ('image', 'text')),
  uploaded_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (room_id) REFERENCES rooms(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Admin action log
CREATE TABLE IF NOT EXISTS admin_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_id INTEGER NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT CHECK(target_type IN ('room', 'user', 'transaction')),
  target_id INTEGER,
  note TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (admin_id) REFERENCES users(id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms(status);
CREATE INDEX IF NOT EXISTS idx_rooms_creator ON rooms(creator_id);
CREATE INDEX IF NOT EXISTS idx_credit_transactions_user ON credit_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON chat_messages(room_id);
-- Room notifications
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read INTEGER DEFAULT 0 CHECK(is_read IN (0, 1)),
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

-- Insert default admin user (password: Freshy1871.)
INSERT OR IGNORE INTO users (username, email, password_hash, display_name, role, credits)
VALUES ('admin', 'admin@efootball.center', '$2b$10$A38pthypS3W9Xh2kv8BCvO8L5SaKb2FEZfvpHYn9qlYaXeKKwtFB6', 'Admin Master', 'admin', 999999);

-- Saved bank accounts for withdrawal
CREATE TABLE IF NOT EXISTS saved_bank_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  bank_name TEXT NOT NULL,
  bank_account TEXT NOT NULL,
  account_name TEXT NOT NULL,
  contact_info TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_saved_bank_accounts_user ON saved_bank_accounts(user_id);

-- Password resets table
CREATE TABLE IF NOT EXISTS password_resets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  email TEXT NOT NULL,
  code TEXT NOT NULL,
  token TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used INTEGER DEFAULT 0 CHECK(used IN (0, 1)),
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_password_resets_email ON password_resets(email);
CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets(token);
