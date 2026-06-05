import fs from "fs/promises";
import { gitService } from "@/server/services/git.service";

const TEST_REPO = "https://github.com/vercel/next.js";
const TEST_DEPLOYMENT_ID = "git-clone-test";

async function main() {
  console.log(`Cloning ${TEST_REPO}...`);

  const targetPath = await gitService.clone(TEST_REPO, TEST_DEPLOYMENT_ID);

  const entries = await fs.readdir(targetPath);
  const hasPackageJson = entries.includes("package.json");

  if (!hasPackageJson) {
    throw new Error(`Clone succeeded but package.json was not found in ${targetPath}`);
  }

  console.log(`Clone OK: ${targetPath}`);
  console.log(`Found ${entries.length} entries including package.json`);
}

main().catch((error) => {
  console.error("Git clone test failed:", error);
  process.exit(1);
});
