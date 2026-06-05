import fs from "fs/promises";
import path from "path";

export async function parseDockerfileExpose(
  contextPath: string,
  dockerfilePath: string,
): Promise<number | undefined> {
  const dockerfile = path.isAbsolute(dockerfilePath)
    ? dockerfilePath
    : path.join(contextPath, dockerfilePath);

  let content: string;

  try {
    content = await fs.readFile(dockerfile, "utf8");
  } catch {
    return undefined;
  }

  const match = content.match(/^EXPOSE\s+(\d+)/im);
  return match ? Number(match[1]) : undefined;
}

export function resolveTraefikPort(
  configuredPort: number,
  exposePort: number | undefined,
): number {
  return exposePort ?? configuredPort;
}
