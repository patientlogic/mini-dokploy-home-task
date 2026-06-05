import { execa } from "execa";
import type { JobLogger } from "@/server/logs/log-hub";

function writeChunk(
  logger: JobLogger | undefined,
  phase: string,
  chunk: Buffer,
  level: "info" | "error" = "info",
) {
  if (!logger) {
    return;
  }

  for (const line of chunk.toString().split(/\r?\n/).filter(Boolean)) {
    if (level === "error") {
      logger.error(line, phase);
    } else {
      logger.info(line, phase);
    }
  }
}

export async function runLogged(
  logger: JobLogger | undefined,
  phase: string,
  command: string,
  args: string[],
) {
  logger?.info(`$ ${command} ${args.join(" ")}`, phase);

  try {
    const subprocess = execa(command, args);

    subprocess.stdout?.on("data", (chunk: Buffer) => {
      writeChunk(logger, phase, chunk);
    });

    subprocess.stderr?.on("data", (chunk: Buffer) => {
      writeChunk(logger, phase, chunk);
    });

    await subprocess;
    logger?.info("Command finished", phase);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger?.error(message, phase);
    throw error;
  }
}
