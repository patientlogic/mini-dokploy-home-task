import { z } from "zod";
import { deploymentService } from "@/server/services/deployment.service";
import { publicProcedure, router } from "../trpc";

const createDeploymentInput = z.object({
  repoUrl: z.string().url(),
  dockerfilePath: z.string().min(1),
  port: z.number().int().positive(),
});

export const deploymentRouter = router({
  list: publicProcedure.query(() => {
    return deploymentService.list();
  }),

  create: publicProcedure
    .input(createDeploymentInput)
    .mutation(({ input }) => {
      return deploymentService.create({
        repoUrl: input.repoUrl,
        dockerfilePath: input.dockerfilePath,
        port: input.port,
      });
    }),

  redeploy: publicProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ input }) => {
      return deploymentService.redeploy(input.id);
    }),

  delete: publicProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ input }) => {
      return deploymentService.delete(input.id);
    }),
});
