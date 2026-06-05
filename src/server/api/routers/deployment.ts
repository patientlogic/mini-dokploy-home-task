import { nanoid } from "nanoid";
import { z } from "zod";
import { deployments } from "@/server/db/schema";
import { publicProcedure, router } from "../trpc";

const createDeploymentInput = z.object({
  repoUrl: z.string().url(),
  dockerfilePath: z.string().min(1),
  exposedPort: z.number().int().positive(),
  subdomain: z.string().min(1),
});

export const deploymentRouter = router({
  list: publicProcedure.query(({ ctx }) => {
    return ctx.db.select().from(deployments);
  }),

  create: publicProcedure
    .input(createDeploymentInput)
    .mutation(async ({ ctx, input }) => {
      const id = nanoid();
      const serviceName = `${input.subdomain}-service`;
      const imageName = `mini-dokploy/${input.subdomain}`;

      await ctx.db.insert(deployments).values({
        id,
        repoUrl: input.repoUrl,
        dockerfilePath: input.dockerfilePath,
        exposedPort: input.exposedPort,
        subdomain: input.subdomain,
        serviceName,
        imageName,
        status: "pending",
      });

      return { id };
    }),

  redeploy: publicProcedure
    .input(z.object({ id: z.string() }))
    .mutation(() => {
      return { ok: true as const };
    }),

  remove: publicProcedure
    .input(z.object({ id: z.string() }))
    .mutation(() => {
      return { ok: true as const };
    }),
});
