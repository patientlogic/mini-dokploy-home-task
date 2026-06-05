import { z } from "zod";
import { TRPCError } from "@trpc/server";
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
    const userId = ctx.session.user.id;

    if (!userId) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "Missing user id in session",
      });
    }

    return deploymentService.list(userId);
  }),

  create: protectedProcedure
    .input(createDeploymentInput)
    .mutation(({ ctx, input }) => {
      const userId = ctx.session.user.id;

      if (!userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Missing user id in session",
        });
      }

      return deploymentService.create(userId, {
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
      const userId = ctx.session.user.id;

      if (!userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Missing user id in session",
        });
      }

      return deploymentService.redeploy(userId, input.id, input.jobId);
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ ctx, input }) => {
      const userId = ctx.session.user.id;

      if (!userId) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Missing user id in session",
        });
      }

      return deploymentService.delete(userId, input.id);
    }),
});
