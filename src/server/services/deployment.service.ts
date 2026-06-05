import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { db } from "@/server/db/db";
import { deployments } from "@/server/db/schema";
import { generateSubdomain, subdomainSlug } from "@/server/lib/subdomain";
import { dockerService } from "./docker.service";
import { gitService } from "./git.service";

export type CreateDeploymentInput = {
  repoUrl: string;
  dockerfilePath: string;
  port: number;
};

export const deploymentService = {
  async list() {
    return db.select().from(deployments);
  },

  async create(input: CreateDeploymentInput) {
    const id = nanoid();
    const subdomain = generateSubdomain();
    const slug = subdomainSlug(subdomain);
    const serviceName = `${slug}-service`;
    const imageName = `mini-dokploy/${slug}`;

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
    });

    await db.insert(deployments).values({
      id,
      repoUrl: input.repoUrl,
      dockerfilePath: input.dockerfilePath,
      exposedPort: input.port,
      subdomain,
      serviceName,
      imageName,
      status: "READY",
      createdAt: new Date(),
    });

    return { id, subdomain };
  },

  async redeploy(id: string) {
    const [deployment] = await db
      .select()
      .from(deployments)
      .where(eq(deployments.id, id));

    if (!deployment) {
      throw new Error("Deployment not found");
    }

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
    });

    await db
      .update(deployments)
      .set({ status: "READY" })
      .where(eq(deployments.id, id));

    return { ok: true as const, subdomain: deployment.subdomain };
  },

  async delete(id: string) {
    const [deployment] = await db
      .select()
      .from(deployments)
      .where(eq(deployments.id, id));

    if (!deployment) {
      throw new Error("Deployment not found");
    }

    await dockerService.removeService(deployment.serviceName);
    await db.delete(deployments).where(eq(deployments.id, id));

    return { ok: true as const };
  },
};
