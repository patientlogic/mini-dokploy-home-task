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
    void input;
    // Stub: will build the Docker image from the cloned repo.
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
