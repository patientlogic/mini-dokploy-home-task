import path from "path";
import { execa } from "execa";
import {
  labelsToDockerArgs,
  type DockerLabel,
} from "@/server/lib/docker-labels";
import { runLogged } from "@/server/lib/run-logged";
import { getJobLogger } from "@/server/logs/log-hub";
import { subdomainSlug } from "@/server/lib/subdomain";

const TRAEFIK_NETWORK = "traefik-public";

export type BuildImageInput = {
  dockerfilePath: string;
  imageName: string;
  contextPath: string;
  jobId?: string;
};

export type DeployServiceInput = {
  serviceName: string;
  imageName: string;
  port: number;
  subdomain: string;
  customLabels?: DockerLabel[];
  jobId?: string;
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

function buildTraefikLabels(input: DeployServiceInput): DockerLabel[] {
  const routerName = subdomainSlug(input.subdomain);

  return [
    { key: "traefik.enable", value: "true" },
    {
      key: `traefik.http.routers.${routerName}.rule`,
      value: `Host(\`${input.subdomain}\`)`,
    },
    {
      key: `traefik.http.routers.${routerName}.entrypoints`,
      value: "web",
    },
    {
      key: `traefik.http.routers.${routerName}.service`,
      value: routerName,
    },
    {
      key: `traefik.http.services.${routerName}.loadbalancer.server.port`,
      value: String(input.port),
    },
  ];
}

export const dockerService = {
  async buildImage(input: BuildImageInput): Promise<void> {
    const log = getJobLogger(input.jobId);
    const dockerfile = path.isAbsolute(input.dockerfilePath)
      ? input.dockerfilePath
      : path.join(input.contextPath, input.dockerfilePath);

    log?.info(`Building image ${input.imageName}`, "build");

    await runLogged(log, "build", "docker", [
      "build",
      "-t",
      input.imageName,
      "-f",
      dockerfile,
      input.contextPath,
    ]);
  },

  async deployService(input: DeployServiceInput): Promise<void> {
    const log = getJobLogger(input.jobId);
    const image = normalizeImageName(input.imageName);
    const labels = [
      ...buildTraefikLabels(input),
      ...(input.customLabels ?? []),
    ];

    log?.info(`Creating Swarm service ${input.serviceName}`, "deploy");

    await runLogged(log, "deploy", "docker", [
      "service",
      "create",
      "--name",
      input.serviceName,
      "--network",
      TRAEFIK_NETWORK,
      ...labelsToDockerArgs(labels),
      image,
    ]);
  },

  async removeService(serviceName: string, jobId?: string): Promise<void> {
    const log = getJobLogger(jobId);

    if (!(await serviceExists(serviceName))) {
      log?.info(`Service ${serviceName} not found, skipping removal`, "deploy");
      return;
    }

    log?.info(`Removing service ${serviceName}`, "deploy");
    await runLogged(log, "deploy", "docker", [
      "service",
      "rm",
      "-f",
      serviceName,
    ]);
  },
};
