import fs from "fs/promises";
import path from "path";
import simpleGit from "simple-git";

const WORKSPACE_DIR = "workspace";

export class GitService {
  getDeploymentPath(deploymentId: string): string {
    return path.join(process.cwd(), WORKSPACE_DIR, deploymentId);
  }

  async ensureWorkspace(): Promise<void> {
    await fs.mkdir(path.join(process.cwd(), WORKSPACE_DIR), { recursive: true });
  }

  async clone(repoUrl: string, deploymentId: string): Promise<string> {
    await this.ensureWorkspace();

    const targetPath = this.getDeploymentPath(deploymentId);

    await fs.rm(targetPath, { recursive: true, force: true });

    await simpleGit().clone(repoUrl, targetPath, ["--depth", "1"]);

    return targetPath;
  }
}

export const gitService = new GitService();
