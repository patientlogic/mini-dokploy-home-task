import { and, desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/server/db/db";
import { deployments } from "@/server/db/schema";
import {
  normalizeCustomLabels,
  parseStoredLabels,
  serializeLabels,
  type DockerLabel,
} from "@/server/lib/docker-labels";
import {
  parseDockerfileExpose,
  resolveTraefikPort,
} from "@/server/lib/dockerfile-expose";
import { generateSubdomain, subdomainSlug } from "@/server/lib/subdomain";
import { getJobLogger, type JobLogger } from "@/server/logs/log-hub";
import { dockerService } from "./docker.service";
import { gitService } from "./git.service";

export type CreateDeploymentInput = {
  repoUrl: string;
  dockerfilePath: string;
  port: number;
  customLabels?: DockerLabel[];
  jobId?: string;
};

async function getDeploymentForUser(userId: string, id: string) {
  const [deployment] = await db
    .select()
    .from(deployments)
    .where(and(eq(deployments.id, id), eq(deployments.userId, userId)));

  if (!deployment) {
    throw new Error("Deployment not found");
  }

  return deployment;
}

async function resolveServicePort(
  workDir: string,
  dockerfilePath: string,
  configuredPort: number,
  log?: JobLogger,
): Promise<number> {
  const exposePort = await parseDockerfileExpose(workDir, dockerfilePath);
  const port = resolveTraefikPort(configuredPort, exposePort);

  if (exposePort && exposePort !== configuredPort) {
    log?.info(
      `Using port ${port} from Dockerfile EXPOSE (form specified ${configuredPort})`,
      "deploy",
    );
  }

  return port;
}

export const deploymentService = {
  createJob() {
    return { jobId: nanoid() };
  },

  async list(userId: string) {
    return db
      .select()
      .from(deployments)
      .where(eq(deployments.userId, userId))
      .orderBy(desc(deployments.createdAt));
  },

  async create(userId: string, input: CreateDeploymentInput) {
    const log = getJobLogger(input.jobId);

    const id = nanoid();
    const subdomain = generateSubdomain();
    const slug = subdomainSlug(subdomain);
    const serviceName = `${slug}-service`;
    const imageName = `mini-dokploy/${slug}`;
    const customLabels = normalizeCustomLabels(input.customLabels ?? []);

    try {
      log?.info("Starting deployment", "deploy");
      log?.info(`Subdomain: ${subdomain}`, "deploy");

      await db.insert(deployments).values({
        id,
        userId,
        repoUrl: input.repoUrl,
        dockerfilePath: input.dockerfilePath,
        exposedPort: input.port,
        subdomain,
        serviceName,
        imageName,
        status: "DEPLOYING",
        customLabels: serializeLabels(customLabels),
        createdAt: new Date(),
      });

      const workDir = await gitService.clone(input.repoUrl, id, input.jobId);
      const port = await resolveServicePort(
        workDir,
        input.dockerfilePath,
        input.port,
        log,
      );
      await dockerService.buildImage({
        dockerfilePath: input.dockerfilePath,
        imageName,
        contextPath: workDir,
        jobId: input.jobId,
      });
      await dockerService.deployService({
        serviceName,
        imageName,
        port,
        subdomain,
        customLabels,
        jobId: input.jobId,
      });

      await db
        .update(deployments)
        .set({ status: "READY", exposedPort: port })
        .where(eq(deployments.id, id));

      log?.info(`Deployment ready at http://${subdomain}`, "deploy");

      return { id, subdomain };
    } catch (error) {
      await dockerService.removeService(serviceName, input.jobId).catch(() => {});
      await db.delete(deployments).where(eq(deployments.id, id)).catch(() => {});

      const message = error instanceof Error ? error.message : String(error);
      log?.error(message, "deploy");
      throw error;
    }
  },

  async redeploy(userId: string, id: string, jobId?: string) {
    const log = getJobLogger(jobId);

    try {
      log?.info(`Starting redeploy for ${id}`, "deploy");

      const deployment = await getDeploymentForUser(userId, id);
      const customLabels = parseStoredLabels(deployment.customLabels);

      await db
        .update(deployments)
        .set({ status: "DEPLOYING" })
        .where(eq(deployments.id, id));

      await dockerService.removeService(deployment.serviceName, jobId);

      const workDir = await gitService.clone(deployment.repoUrl, id, jobId);
      const port = await resolveServicePort(
        workDir,
        deployment.dockerfilePath,
        deployment.exposedPort,
        log,
      );
      await dockerService.buildImage({
        dockerfilePath: deployment.dockerfilePath,
        imageName: deployment.imageName,
        contextPath: workDir,
        jobId,
      });
      await dockerService.deployService({
        serviceName: deployment.serviceName,
        imageName: deployment.imageName,
        port,
        subdomain: deployment.subdomain,
        customLabels,
        jobId,
      });

      await db
        .update(deployments)
        .set({ status: "READY", exposedPort: port })
        .where(eq(deployments.id, id));

      log?.info(
        `Redeploy complete at http://${deployment.subdomain}`,
        "deploy",
      );

      return { ok: true as const, subdomain: deployment.subdomain };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log?.error(message, "deploy");
      throw error;
    }
  },

  async delete(userId: string, id: string) {
    const deployment = await getDeploymentForUser(userId, id);

    await dockerService.removeService(deployment.serviceName);
    await db.delete(deployments).where(eq(deployments.id, id));

    return { ok: true as const };
  },
};
