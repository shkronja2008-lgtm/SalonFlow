import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL } from "./schema.ts";
import { seedDatabase } from "./seed.ts";

interface DbGlobal {
  __salonflowDb?: DatabaseSync;
  __salonflowDbPath?: string;
}

const globalStore = globalThis as unknown as DbGlobal;

export function getDbPath(): string {
  const fromEnv = process.env.SALONFLOW_DB_PATH?.trim();
  return fromEnv ? path.resolve(fromEnv) : path.join(process.cwd(), "data", "salonflow.db");
}

export function getDb(): DatabaseSync {
  const dbPath = getDbPath();
  if (globalStore.__salonflowDb && globalStore.__salonflowDbPath === dbPath) {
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
  db.exec(SCHEMA_SQL);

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
