import { z } from "zod";
import { deploymentService } from "@/server/services/deployment.service";
import { protectedProcedure, router } from "../trpc";

const dockerLabelInput = z.object({
  key: z.string().min(1),
  value: z.string(),
});

const createDeploymentInput = z.object({
  repoUrl: z.string().url(),
  dockerfilePath: z.string().min(1),
  port: z.number().int().positive(),
  customLabels: z.array(dockerLabelInput).optional(),
  jobId: z.string().min(1).optional(),
});

export const deploymentRouter = router({
  createJob: protectedProcedure.mutation(() => {
    return deploymentService.createJob();
  }),

  list: protectedProcedure.query(({ ctx }) => {
    return deploymentService.list(ctx.user.id);
  }),

  create: protectedProcedure
    .input(createDeploymentInput)
    .mutation(({ ctx, input }) => {
      return deploymentService.create(ctx.user.id, {
        repoUrl: input.repoUrl,
        dockerfilePath: input.dockerfilePath,
        port: input.port,
        customLabels: input.customLabels,
        jobId: input.jobId,
      });
    }),

  redeploy: protectedProcedure
    .input(z.object({ id: z.string(), jobId: z.string().min(1).optional() }))
    .mutation(({ ctx, input }) => {
      return deploymentService.redeploy(ctx.user.id, input.id, input.jobId);
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ ctx, input }) => {
      return deploymentService.delete(ctx.user.id, input.id);
    }),
});
