import { initTRPC } from "@trpc/server";
import { db } from "@/server/db/db";

export const createTRPCContext = async () => ({
  db,
});

const t = initTRPC.context<typeof createTRPCContext>().create();

export const router = t.router;
export const publicProcedure = t.procedure;
