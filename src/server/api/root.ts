import { deploymentRouter } from "./routers/deployment";
import { router } from "./trpc";

export const appRouter = router({
  deployment: deploymentRouter,
});

export type AppRouter = typeof appRouter;
