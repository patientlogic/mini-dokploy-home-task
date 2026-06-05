import path from "path";
import { execa } from "execa";
import { subdomainSlug } from "@/server/lib/subdomain";

const TRAEFIK_NETWORK = "traefik-public";

export type BuildImageInput = {
  dockerfilePath: string;
  imageName: string;
  contextPath: string;
};

export type DeployServiceInput = {
  serviceName: string;
  imageName: string;
  port: number;
  subdomain: string;
};

async function serviceExists(serviceName: string): Promise<boolean> {
  try {
    await execa("docker", ["service", "inspect", serviceName]);
    return true;
  } catch {
    return false;
  }
}

function normalizeImageName(imageName: string): string {
  return imageName.includes(":") ? imageName : `${imageName}:latest`;
}

export const dockerService = {
  async buildImage(input: BuildImageInput): Promise<void> {
    const dockerfile = path.isAbsolute(input.dockerfilePath)
      ? input.dockerfilePath
      : path.join(input.contextPath, input.dockerfilePath);

    await execa("docker", [
      "build",
      "-t",
      input.imageName,
      "-f",
      dockerfile,
      input.contextPath,
    ]);
  },

  async deployService(input: DeployServiceInput): Promise<void> {
    const routerName = subdomainSlug(input.subdomain);
    const image = normalizeImageName(input.imageName);

    if (await serviceExists(input.serviceName)) {
      await execa("docker", ["service", "rm", "-f", input.serviceName]);
    }

    await execa("docker", [
      "service",
      "create",
      "--name",
      input.serviceName,
      "--network",
      TRAEFIK_NETWORK,
      "--label",
      "traefik.enable=true",
      "--label",
      `traefik.http.routers.${routerName}.rule=Host(\`${input.subdomain}\`)`,
      "--label",
      `traefik.http.routers.${routerName}.entrypoints=web`,
      "--label",
      `traefik.http.routers.${routerName}.service=${routerName}`,
      "--label",
      `traefik.http.services.${routerName}.loadbalancer.server.port=${String(input.port)}`,
      image,
    ]);
  },

  async removeService(serviceName: string): Promise<void> {
    if (!(await serviceExists(serviceName))) {
      return;
    }

    await execa("docker", ["service", "rm", "-f", serviceName]);
  },
};
