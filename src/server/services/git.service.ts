import fs from "fs/promises";
import simpleGit from "simple-git";
import { getJobLogger } from "@/server/logs/log-hub";
import { WORKSPACE_DIR } from "@/server/lib/paths";

export class GitService {
  getDeploymentPath(deploymentId: string): string {
    return `${WORKSPACE_DIR}/${deploymentId}`;
  }

  async ensureWorkspace(): Promise<void> {
    await fs.mkdir(WORKSPACE_DIR, { recursive: true });
  }

  async clone(
    repoUrl: string,
    deploymentId: string,
    jobId?: string,
  ): Promise<string> {
    const log = getJobLogger(jobId);

    await this.ensureWorkspace();

    const targetPath = this.getDeploymentPath(deploymentId);

    log?.info(`Removing existing workspace at ${targetPath}`, "git");
    await fs.rm(targetPath, { recursive: true, force: true });

    log?.info(`Cloning ${repoUrl} (shallow)`, "git");
    await simpleGit().clone(repoUrl, targetPath, ["--depth", "1"]);
    log?.info(`Clone complete: ${targetPath}`, "git");

    return targetPath;
  }
}

export const gitService = new GitService();
