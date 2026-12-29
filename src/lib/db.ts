import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { SCHEMA_SQL } from "./schema.ts";
import { backfillSeedLocations, seedDatabase } from "./seed.ts";

interface DbGlobal {
  __salonflowDb?: DatabaseSync;
  __salonflowDbPath?: string;
}

const globalStore = globalThis as unknown as DbGlobal;

// Bump when schema.ts changes so databases created by older builds are upgraded in place.
const SCHEMA_VERSION = 2;

const BUSINESS_LOCATION_COLUMNS: [string, string][] = [
  ["location_lat", "REAL"],
  ["location_lng", "REAL"],
  ["location_image", "TEXT NOT NULL DEFAULT ''"],
  ["location_notes", "TEXT NOT NULL DEFAULT ''"],
  ["private_parking", "INTEGER NOT NULL DEFAULT 0"],
  ["private_parking_spaces", "INTEGER"],
  ["private_parking_notes", "TEXT NOT NULL DEFAULT ''"],
];

function ensureSchema(db: DatabaseSync): void {
  const row = db.prepare("PRAGMA user_version").get() as { user_version: number };
  if (row.user_version >= SCHEMA_VERSION) return;

  db.exec(SCHEMA_SQL);
  const existingColumns = new Set(
    (db.prepare("PRAGMA table_info(businesses)").all() as { name: string }[]).map((column) => column.name),
  );
  for (const [name, definition] of BUSINESS_LOCATION_COLUMNS) {
    if (!existingColumns.has(name)) {
      db.exec(`ALTER TABLE businesses ADD COLUMN ${name} ${definition}`);
    }
  }
  backfillSeedLocations(db);
  db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

export function getDbPath(): string {
  const fromEnv = process.env.SALONFLOW_DB_PATH?.trim();
  if (fromEnv) return path.resolve(fromEnv);
  // Vercel's serverless filesystem is read-only except for /tmp, so the default
  // data/ path cannot be created there; fall back to /tmp (ephemeral, per instance).
  if (process.env.VERCEL) return path.join(os.tmpdir(), "salonflow.db");
  return path.join(process.cwd(), "data", "salonflow.db");
}

export function getDb(): DatabaseSync {
  const dbPath = getDbPath();
  if (globalStore.__salonflowDb && globalStore.__salonflowDbPath === dbPath) {
    // Dev hot-reload keeps the connection alive across code edits, so re-check the version here.
    ensureSchema(globalStore.__salonflowDb);
    return globalStore.__salonflowDb;
  }
  if (globalStore.__salonflowDb) {
    try {
      globalStore.__salonflowDb.close();
    } catch {
      // Ignore close errors for stale handles.
    }
    globalStore.__salonflowDb = undefined;
  }

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  ensureSchema(db);

  const count = db.prepare("SELECT COUNT(*) AS count FROM businesses").get() as { count: number };
  if (count.count === 0) {
    seedDatabase(db);
  }

  globalStore.__salonflowDb = db;
  globalStore.__salonflowDbPath = dbPath;
  return db;
}

export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // Ignore rollback failures.
    }
    throw error;
  }
}

export function nowISO(): string {
  return new Date().toISOString();
}
