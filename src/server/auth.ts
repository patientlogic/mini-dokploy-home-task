import fs from "fs";
import Database from "better-sqlite3";
import { betterAuth } from "better-auth";
import { DB_PATH, DATA_DIR } from "@/server/lib/paths";

fs.mkdirSync(DATA_DIR, { recursive: true });

const authDatabase = new Database(DB_PATH);

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  database: authDatabase,
  emailAndPassword: {
    enabled: true,
  },
});

export type Session = typeof auth.$Infer.Session;
