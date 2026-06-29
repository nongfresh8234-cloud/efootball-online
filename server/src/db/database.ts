import Database from 'better-sqlite3';
import { existsSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DB_PATH = join(__dirname, '..', '..', 'data', 'efootball.db');

// Ensure data directory exists
import { mkdirSync } from 'fs';
mkdirSync(join(__dirname, '..', '..', 'data'), { recursive: true });

const db = new Database(DB_PATH);

// Enable WAL mode for better concurrent performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
const schemaPath = existsSync(join(__dirname, 'schema.sql'))
  ? join(__dirname, 'schema.sql')
  : join(__dirname, '..', '..', 'src', 'db', 'schema.sql');
const schema = readFileSync(schemaPath, 'utf-8');
db.exec(schema);

const userColumns = db.prepare("PRAGMA table_info(users)").all() as Array<{ name: string }>;
const hasUserColumn = (name: string) => userColumns.some((column) => column.name === name);

if (!hasUserColumn('phone')) {
  db.exec('ALTER TABLE users ADD COLUMN phone TEXT');
}

if (!hasUserColumn('google_id')) {
  db.exec('ALTER TABLE users ADD COLUMN google_id TEXT');
}

if (!hasUserColumn('auth_provider')) {
  db.exec("ALTER TABLE users ADD COLUMN auth_provider TEXT DEFAULT 'password'");
  db.exec("UPDATE users SET auth_provider = 'password' WHERE auth_provider IS NULL");
}

if (hasUserColumn('phone_or_line') && hasUserColumn('phone')) {
  db.exec('UPDATE users SET phone = phone_or_line WHERE phone IS NULL AND phone_or_line IS NOT NULL');
}

if (!hasUserColumn('is_banned')) {
  db.exec('ALTER TABLE users ADD COLUMN is_banned INTEGER DEFAULT 0');
}

const roomColumns = db.prepare("PRAGMA table_info(rooms)").all() as Array<{ name: string }>;
const hasRoomColumn = (name: string) => roomColumns.some((column) => column.name === name);

if (!hasRoomColumn('claimed_winner_id')) {
  db.exec('ALTER TABLE rooms ADD COLUMN claimed_winner_id INTEGER');
}
if (!hasRoomColumn('claimed_at')) {
  db.exec('ALTER TABLE rooms ADD COLUMN claimed_at TEXT');
}

db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL');

if (process.env.ADMIN_PASSWORD) {
  try {
    const hash = bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10);
    db.prepare("UPDATE users SET password_hash = ? WHERE username = 'admin'").run(hash);
    console.log('🛡️ Secure admin password synchronized from environment');
  } catch (err) {
    console.error('Failed to sync admin password:', err);
  }
}

console.log('✅ Database initialized at', DB_PATH);

export default db;
