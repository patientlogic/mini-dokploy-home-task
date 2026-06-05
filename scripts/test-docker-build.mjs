import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { execa } from "execa";
import simpleGit from "simple-git";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, "..");

const TEST_REPO = "https://github.com/traefik/whoami";
const TEST_DEPLOYMENT_ID = "docker-build-test";
const TEST_IMAGE = "mini-dokploy/whoami-test";

async function clone(repoUrl, deploymentId) {
  const workspaceDir = path.join(rootDir, "workspace");
  const targetPath = path.join(workspaceDir, deploymentId);

  await fs.mkdir(workspaceDir, { recursive: true });
  await fs.rm(targetPath, { recursive: true, force: true });
  await simpleGit().clone(repoUrl, targetPath, ["--depth", "1"]);

  return targetPath;
}

async function buildImage({ imageName, dockerfilePath, contextPath }) {
  const dockerfile = path.isAbsolute(dockerfilePath)
    ? dockerfilePath
    : path.join(contextPath, dockerfilePath);

  await execa("docker", [
    "build",
    "-t",
    imageName,
    "-f",
    dockerfile,
    contextPath,
  ]);
}

async function main() {
  console.log(`Cloning ${TEST_REPO}...`);
  const repoPath = await clone(TEST_REPO, TEST_DEPLOYMENT_ID);

  console.log(`Building image ${TEST_IMAGE}...`);
  await buildImage({
    imageName: TEST_IMAGE,
    dockerfilePath: "Dockerfile",
    contextPath: repoPath,
  });

  console.log(`Build OK: ${TEST_IMAGE}`);
  console.log("Run `docker images` to verify the image.");
}

main().catch((error) => {
  console.error("Docker build test failed:", error);
  process.exit(1);
});
