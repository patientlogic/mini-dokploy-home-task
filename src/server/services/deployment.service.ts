import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import path from "path";
import { db } from "@/server/db/db";
import { deployments } from "@/server/db/schema";
import { dockerService } from "./docker.service";
import { gitService } from "./git.service";

export type CreateDeploymentInput = {
  repoUrl: string;
  dockerfilePath: string;
  port: number;
};

function deriveSubdomain(repoUrl: string): string {
  const pathname = new URL(repoUrl).pathname.replace(/\/$/, "");
  const repoName = pathname.split("/").pop() ?? "app";
  return repoName.replace(/\.git$/, "");
}

export const deploymentService = {
  async list() {
    return db.select().from(deployments);
  },

  async create(input: CreateDeploymentInput) {
    const id = nanoid();
    const subdomain = deriveSubdomain(input.repoUrl);
    const serviceName = `${subdomain}-service`;
    const imageName = `mini-dokploy/${subdomain}`;
    const workDir = path.join(process.cwd(), ".deployments", id);

    await db.insert(deployments).values({
      id,
      repoUrl: input.repoUrl,
      dockerfilePath: input.dockerfilePath,
      exposedPort: input.port,
      subdomain,
      serviceName,
      imageName,
      status: "pending",
    });

    await gitService.clone(input.repoUrl, workDir);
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

    return { id };
  },

  async redeploy(id: string) {
    const [deployment] = await db
      .select()
      .from(deployments)
      .where(eq(deployments.id, id));

    if (!deployment) {
      throw new Error("Deployment not found");
    }

    const workDir = path.join(process.cwd(), ".deployments", id);

    await gitService.clone(deployment.repoUrl, workDir);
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

    return { ok: true as const };
  },

  async remove(id: string) {
    const [deployment] = await db
      .select()
      .from(deployments)
      .where(eq(deployments.id, id));

    if (!deployment) {
      throw new Error("Deployment not found");
    }

    await dockerService.removeService(deployment.serviceName);

    return { ok: true as const };
  },
};
