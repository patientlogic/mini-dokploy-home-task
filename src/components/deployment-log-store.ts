import type { LogLine } from "@/server/logs/log-hub";

const linesByJob = new Map<string, LogLine[]>();
const jobByDeployment = new Map<string, string>();

export const deploymentLogStore = {
  activeJobId: null as string | null,
  lastJobId: null as string | null,
  dismissedJobIds: new Set<string>(),

  getLines(jobId: string) {
    return linesByJob.get(jobId) ?? [];
  },

  hasLogs(jobId: string) {
    return this.getLines(jobId).length > 0;
  },

  appendLine(jobId: string, line: LogLine) {
    const lines = linesByJob.get(jobId) ?? [];
    const isDuplicate = lines.some(
      (existing) =>
        existing.ts === line.ts &&
        existing.phase === line.phase &&
        existing.message === line.message,
    );

    if (!isDuplicate) {
      linesByJob.set(jobId, [...lines, line]);
    }
  },

  setActiveJobId(jobId: string | null) {
    this.activeJobId = jobId;
    if (jobId) {
      this.lastJobId = jobId;
      this.dismissedJobIds.delete(jobId);
    }
  },

  linkDeployment(deploymentId: string, jobId: string) {
    jobByDeployment.set(deploymentId, jobId);
    this.lastJobId = jobId;
  },

  getJobForDeployment(deploymentId: string) {
    return jobByDeployment.get(deploymentId) ?? null;
  },

  getLastJobId() {
    return this.lastJobId;
  },

  dismiss(jobId: string) {
    this.dismissedJobIds.add(jobId);
    if (this.activeJobId === jobId) {
      this.activeJobId = null;
    }
  },

  restore(jobId: string) {
    if (!this.hasLogs(jobId)) {
      return false;
    }

    this.dismissedJobIds.delete(jobId);
    this.activeJobId = jobId;
    return true;
  },

  isDismissed(jobId: string) {
    return this.dismissedJobIds.has(jobId);
  },
};

export function getInitialActiveJobId() {
  const jobId = deploymentLogStore.activeJobId;
  if (!jobId || deploymentLogStore.isDismissed(jobId)) {
    return null;
  }

  return jobId;
}

export function getRestorableJobIds() {
  const jobIds = new Set<string>();

  if (deploymentLogStore.lastJobId) {
    jobIds.add(deploymentLogStore.lastJobId);
  }

  for (const jobId of jobByDeployment.values()) {
    jobIds.add(jobId);
  }

  return [...jobIds].filter((jobId) => deploymentLogStore.hasLogs(jobId));
}
