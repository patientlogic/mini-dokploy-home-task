import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import fs from "fs";
import { DATA_DIR, DB_PATH } from "@/server/lib/paths";

fs.mkdirSync(DATA_DIR, { recursive: true });

const sqlite = new Database(DB_PATH);

const db = drizzle(sqlite);

migrate(db, {
  migrationsFolder: "./drizzle",
});

console.log("Migration completed");
