import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/server/db/db";
import { deployments } from "@/server/db/schema";
import {
  normalizeCustomLabels,
  parseStoredLabels,
  serializeLabels,
  type DockerLabel,
} from "@/server/lib/docker-labels";
import { generateSubdomain, subdomainSlug } from "@/server/lib/subdomain";
import { dockerService } from "./docker.service";
import { gitService } from "./git.service";

export type CreateDeploymentInput = {
  repoUrl: string;
  dockerfilePath: string;
  port: number;
  customLabels?: DockerLabel[];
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

export const deploymentService = {
  async list(userId: string) {
    return db
      .select()
      .from(deployments)
      .where(eq(deployments.userId, userId));
  },

  async create(userId: string, input: CreateDeploymentInput) {
    const id = nanoid();
    const subdomain = generateSubdomain();
    const slug = subdomainSlug(subdomain);
    const serviceName = `${slug}-service`;
    const imageName = `mini-dokploy/${slug}`;
    const customLabels = normalizeCustomLabels(input.customLabels ?? []);

    const workDir = await gitService.clone(input.repoUrl, id);
    await dockerService.buildImage({
      dockerfilePath: input.dockerfilePath,
      imageName,
      contextPath: workDir,
    });
    await dockerService.deployService({
      serviceName,
      imageName,
      port: input.port,
      subdomain,
      customLabels,
    });

    await db.insert(deployments).values({
      id,
      userId,
      repoUrl: input.repoUrl,
      dockerfilePath: input.dockerfilePath,
      exposedPort: input.port,
      subdomain,
      serviceName,
      imageName,
      status: "READY",
      customLabels: serializeLabels(customLabels),
      createdAt: new Date(),
    });

    return { id, subdomain };
  },

  async redeploy(userId: string, id: string) {
    const deployment = await getDeploymentForUser(userId, id);
    const customLabels = parseStoredLabels(deployment.customLabels);

    await dockerService.removeService(deployment.serviceName);

    const workDir = await gitService.clone(deployment.repoUrl, id);
    await dockerService.buildImage({
      dockerfilePath: deployment.dockerfilePath,
      imageName: deployment.imageName,
      contextPath: workDir,
    });
    await dockerService.deployService({
      serviceName: deployment.serviceName,
      imageName: deployment.imageName,
      port: deployment.exposedPort,
      subdomain: deployment.subdomain,
      customLabels,
    });

    await db
      .update(deployments)
      .set({ status: "READY" })
      .where(eq(deployments.id, id));

    return { ok: true as const, subdomain: deployment.subdomain };
  },

  async delete(userId: string, id: string) {
    const deployment = await getDeploymentForUser(userId, id);

    await dockerService.removeService(deployment.serviceName);
    await db.delete(deployments).where(eq(deployments.id, id));

    return { ok: true as const };
  },
};
