import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");

const dataDir = process.env.DATA_DIR ?? path.join(rootDir, "data");
const dbPath = path.join(dataDir, "sqlite.db");
const migrationsFolder = path.join(rootDir, "drizzle");

fs.mkdirSync(dataDir, { recursive: true });

const sqlite = new Database(dbPath);
const db = drizzle(sqlite);

migrate(db, { migrationsFolder });

console.log("Migration completed");
