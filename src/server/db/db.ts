import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import fs from "fs";
import { DATA_DIR, DB_PATH } from "@/server/lib/paths";

fs.mkdirSync(DATA_DIR, { recursive: true });

const sqlite = new Database(DB_PATH);

export const db = drizzle(sqlite);
