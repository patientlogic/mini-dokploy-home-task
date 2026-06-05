import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "fs";
import { DATA_DIR, DB_PATH } from "@/server/lib/paths";

fs.mkdirSync(DATA_DIR, { recursive: true });

declare global {
  var __miniDokployDb: ReturnType<typeof drizzle> | undefined;
}

function createDb() {
  const sqlite = new Database(DB_PATH);
  sqlite.pragma("foreign_keys = ON");
  return drizzle(sqlite);
}

export const db = globalThis.__miniDokployDb ?? createDb();
globalThis.__miniDokployDb = db;
