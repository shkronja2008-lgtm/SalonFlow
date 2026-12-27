import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { SCHEMA_SQL } from "../src/lib/schema.ts";
import { seedDatabase } from "../src/lib/seed.ts";

const reset = process.argv.includes("--reset");
const dbPath = process.env.SALONFLOW_DB_PATH?.trim()
  ? path.resolve(process.env.SALONFLOW_DB_PATH.trim())
  : path.resolve("data", "salonflow.db");

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

if (reset) {
  for (const suffix of ["", "-wal", "-shm"]) {
    const file = `${dbPath}${suffix}`;
    if (fs.existsSync(file)) fs.rmSync(file);
  }
  console.log(`Removed existing database at ${dbPath}`);
}

const db = new DatabaseSync(dbPath);
db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
db.exec(SCHEMA_SQL);

const existing = db.prepare("SELECT COUNT(*) AS count FROM businesses").get();
if (existing.count > 0) {
  console.log(`Database already has ${existing.count} business(es) at ${dbPath}. Use "npm run db:reset" to reseed.`);
  db.close();
  process.exit(0);
}

const summary = seedDatabase(db);
db.close();

if (summary.businesses.length === 0) {
  console.log("Nothing to seed.");
} else {
  console.log(`Seeded database at ${dbPath}`);
  for (const business of summary.businesses) {
    console.log(
      `  • ${business.slug} (id ${business.id}) — ${business.services} services, ${business.staff} staff, ${business.bookings} demo bookings`,
    );
  }
}
