export type LogLevel = "info" | "error";

export type LogLine = {
  ts: number;
  level: LogLevel;
  phase: string;
  message: string;
};

const MAX_HISTORY = 1000;

class LogHub {
  private listeners = new Map<string, Set<(line: LogLine) => void>>();
  private history = new Map<string, LogLine[]>();

  emit(
    jobId: string,
    line: Omit<LogLine, "ts"> | Pick<LogLine, "level" | "phase" | "message">,
  ) {
    const entry: LogLine = {
      ts: Date.now(),
      level: line.level,
      phase: line.phase,
      message: line.message,
    };

    const jobHistory = this.history.get(jobId) ?? [];
    jobHistory.push(entry);

    if (jobHistory.length > MAX_HISTORY) {
      jobHistory.splice(0, jobHistory.length - MAX_HISTORY);
    }

    this.history.set(jobId, jobHistory);

    for (const listener of this.listeners.get(jobId) ?? []) {
      listener(entry);
    }
  }

  subscribe(jobId: string, listener: (line: LogLine) => void) {
    const jobListeners = this.listeners.get(jobId) ?? new Set();
    jobListeners.add(listener);
    this.listeners.set(jobId, jobListeners);

    return () => {
      jobListeners.delete(listener);

      if (jobListeners.size === 0) {
        this.listeners.delete(jobId);
      }
    };
  }

  getHistory(jobId: string) {
    return this.history.get(jobId) ?? [];
  }
}

declare global {
  // Shared between custom server.ts and Next.js API bundles in dev.
  var __miniDokployLogHub: LogHub | undefined;
}

function getLogHub(): LogHub {
  if (!globalThis.__miniDokployLogHub) {
    globalThis.__miniDokployLogHub = new LogHub();
  }

  return globalThis.__miniDokployLogHub;
}

export const logHub = getLogHub();

export type JobLogger = {
  info: (message: string, phase?: string) => void;
  error: (message: string, phase?: string) => void;
};

export function createJobLogger(jobId: string): JobLogger {
  return {
    info(message, phase = "system") {
      logHub.emit(jobId, { level: "info", phase, message });
    },
    error(message, phase = "system") {
      logHub.emit(jobId, { level: "error", phase, message });
    },
  };
}

export function getJobLogger(jobId?: string): JobLogger | undefined {
  return jobId ? createJobLogger(jobId) : undefined;
}
