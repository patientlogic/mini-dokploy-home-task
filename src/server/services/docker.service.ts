import path from "path";
import { execa } from "execa";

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
    void input;
    // Stub: will deploy the service to Docker Swarm.
  },

  async removeService(serviceName: string): Promise<void> {
    void serviceName;
    // Stub: will remove the service from Docker Swarm.
  },
};
