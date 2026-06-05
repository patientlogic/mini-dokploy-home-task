import { execa } from "execa";
import { customAlphabet } from "nanoid";

const nanoid = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 6);
const TRAEFIK_NETWORK = "traefik-public";
const TEST_IMAGE = "mini-dokploy/whoami-test";
const WHOAMI_PORT = 80;
const MAX_ATTEMPTS = 30;
const RETRY_DELAY_MS = 2000;

function generateSubdomain() {
  return `app-${nanoid()}.127.0.0.1.sslip.io`;
}

function subdomainSlug(subdomain) {
  return subdomain.split(".")[0] ?? subdomain;
}

async function serviceExists(serviceName) {
  try {
    await execa("docker", ["service", "inspect", serviceName]);
    return true;
  } catch {
    return false;
  }
}

async function deployService({ serviceName, imageName, port, subdomain }) {
  const routerName = subdomainSlug(subdomain);
  const image = imageName.includes(":") ? imageName : `${imageName}:latest`;

  if (await serviceExists(serviceName)) {
    await execa("docker", ["service", "rm", "-f", serviceName]);
  }

  await execa("docker", [
    "service",
    "create",
    "--name",
    serviceName,
    "--network",
    TRAEFIK_NETWORK,
    "--label",
    "traefik.enable=true",
    "--label",
    `traefik.http.routers.${routerName}.rule=Host(\`${subdomain}\`)`,
    "--label",
    `traefik.http.routers.${routerName}.entrypoints=web`,
    "--label",
    `traefik.http.routers.${routerName}.service=${routerName}`,
    "--label",
    `traefik.http.services.${routerName}.loadbalancer.server.port=${String(port)}`,
    image,
  ]);
}

async function waitForUrl(url) {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, { redirect: "follow" });
      if (response.ok) {
        const body = await response.text();
        console.log(`Attempt ${attempt}: ${response.status} OK`);
        return body;
      }

      console.log(`Attempt ${attempt}: HTTP ${response.status}`);
    } catch (error) {
      console.log(
        `Attempt ${attempt}: ${error instanceof Error ? error.message : error}`,
      );
    }

    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  }

  throw new Error(`Timed out waiting for ${url}`);
}

async function ensurePrerequisites() {
  const { stdout: swarmState } = await execa("docker", [
    "info",
    "--format",
    "{{.Swarm.LocalNodeState}}",
  ]);

  if (swarmState.trim() !== "active") {
    throw new Error("Docker Swarm is not active. Run `docker swarm init`.");
  }

  await execa("docker", ["network", "inspect", TRAEFIK_NETWORK]);

  const { stdout: traefikRunning } = await execa("docker", [
    "ps",
    "--filter",
    "name=traefik",
    "--filter",
    "status=running",
    "--format",
    "{{.Names}}",
  ]);

  if (!traefikRunning.trim()) {
    throw new Error("Traefik is not running. Run `docker compose up -d`.");
  }

  const { stdout: images } = await execa("docker", [
    "images",
    "-q",
    TEST_IMAGE,
  ]);

  if (!images.trim()) {
    throw new Error(
      `Image ${TEST_IMAGE} not found. Run \`npm run test:docker-build\` first.`,
    );
  }
}

async function main() {
  await ensurePrerequisites();

  const subdomain = generateSubdomain();
  const slug = subdomainSlug(subdomain);
  const serviceName = `${slug}-service`;
  const url = `http://${subdomain}`;

  console.log(`Deploying ${serviceName} -> ${url}`);

  await deployService({
    serviceName,
    imageName: TEST_IMAGE,
    port: WHOAMI_PORT,
    subdomain,
  });

  console.log("Waiting for Traefik routing...");
  const body = await waitForUrl(url);

  console.log(`Deploy OK: ${url}`);
  console.log(`Response preview: ${body.slice(0, 120).replace(/\s+/g, " ")}`);
}

main().catch((error) => {
  console.error("Docker deploy test failed:", error);
  process.exit(1);
});
