import Database from 'better-sqlite3';
import { existsSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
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
const userColumns = db.prepare("PRAGMA table_info(users)").all();
const hasUserColumn = (name) => userColumns.some((column) => column.name === name);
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
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google_id ON users(google_id) WHERE google_id IS NOT NULL');
console.log('✅ Database initialized at', DB_PATH);
export default db;
