import { FormEvent, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/router";
import { DeploymentLogPanel } from "@/components/DeploymentLogPanel";
import {
  deploymentLogStore,
  getInitialActiveJobId,
} from "@/components/deployment-log-store";
import { authClient } from "@/utils/auth-client";
import { trpc } from "@/utils/trpc";

function deploymentName(subdomain: string) {
  return subdomain.split(".")[0] ?? subdomain;
}

function deploymentUrl(subdomain: string) {
  return `http://${subdomain}`;
}

function formatCreatedDate(value: Date | string | number) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function StatusBadge({ status }: { status: string }) {
  if (status === "DEPLOYING") {
    return (
      <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-amber-600/20 ring-inset">
        Deploying
      </span>
    );
  }

  const label = status === "READY" ? "Ready" : status;

  return (
    <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 ring-inset">
      {label}
    </span>
  );
}

type LabelRow = {
  key: string;
  value: string;
};

function parseLabelCount(raw: string | null | undefined) {
  if (!raw) {
    return 0;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export default function Home() {
  const router = useRouter();
  const { data: session, isPending: isSessionPending } = authClient.useSession();
  const utils = trpc.useUtils();
  const createJob = trpc.deployment.createJob.useMutation();

  const createDeployment = trpc.deployment.create.useMutation({
    onSuccess: async () => {
      await utils.deployment.list.invalidate();
    },
  });

  const redeployDeployment = trpc.deployment.redeploy.useMutation({
    onSuccess: async () => {
      await utils.deployment.list.invalidate();
    },
  });

  const deleteDeployment = trpc.deployment.delete.useMutation({
    onSuccess: async () => {
      await utils.deployment.list.invalidate();
    },
  });

  const isDeploying =
    createJob.isPending ||
    createDeployment.isPending ||
    redeployDeployment.isPending;

  const { data: deployments, isLoading } = trpc.deployment.list.useQuery(
    undefined,
    {
      enabled: !!session?.user,
      refetchInterval: isDeploying ? 2000 : false,
    },
  );

  const [repoUrl, setRepoUrl] = useState("");
  const [dockerfilePath, setDockerfilePath] = useState("Dockerfile");
  const [port, setPort] = useState("80");
  const [customLabels, setCustomLabels] = useState<LabelRow[]>([]);
  const [activeJobId, setActiveJobIdState] = useState<string | null>(
    getInitialActiveJobId,
  );
  const [logTitle, setLogTitle] = useState("Build / deploy logs");

  const setActiveJobId = (jobId: string | null) => {
    deploymentLogStore.setActiveJobId(jobId);
    setActiveJobIdState(jobId);
  };

  const dismissLogPanel = () => {
    if (activeJobId) {
      deploymentLogStore.dismiss(activeJobId);
    }
    setActiveJobId(null);
  };

  const showLogs = (jobId: string, title: string) => {
    if (!deploymentLogStore.restore(jobId)) {
      return;
    }

    setLogTitle(title);
    setActiveJobId(jobId);
  };

  const showLogsForDeployment = (deploymentId: string, subdomain: string) => {
    const jobId = deploymentLogStore.getJobForDeployment(deploymentId);
    if (!jobId) {
      return;
    }

    showLogs(jobId, `Logs for ${deploymentName(subdomain)}`);
  };

  const showLastLogs = () => {
    const jobId = deploymentLogStore.getLastJobId();
    if (!jobId) {
      return;
    }

    showLogs(jobId, "Last deploy logs");
  };

  const canShowLastLogs =
    !activeJobId &&
    deploymentLogStore.getLastJobId() &&
    deploymentLogStore.hasLogs(deploymentLogStore.getLastJobId()!);

  const addLabelRow = () => {
    setCustomLabels((current) => [...current, { key: "", value: "" }]);
  };

  const updateLabelRow = (
    index: number,
    field: keyof LabelRow,
    value: string,
  ) => {
    setCustomLabels((current) =>
      current.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row,
      ),
    );
  };

  const removeLabelRow = (index: number) => {
    setCustomLabels((current) => current.filter((_, rowIndex) => rowIndex !== index));
  };

  const handleDeploy = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const { jobId } = await createJob.mutateAsync();
    flushSync(() => {
      setLogTitle("New deployment logs");
      setActiveJobId(jobId);
    });

    void utils.deployment.list.invalidate();

    const result = await createDeployment.mutateAsync({
      repoUrl,
      dockerfilePath,
      port: Number(port),
      customLabels: customLabels.filter((label) => label.key.trim()),
      jobId,
    });

    deploymentLogStore.linkDeployment(result.id, jobId);
  };

  const handleRedeploy = async (id: string) => {
    const { jobId } = await createJob.mutateAsync();
    flushSync(() => {
      setLogTitle("Redeploy logs");
      setActiveJobId(jobId);
    });

    deploymentLogStore.linkDeployment(id, jobId);

    void utils.deployment.list.invalidate();

    await redeployDeployment.mutateAsync({ id, jobId });
  };

  const isBusy =
    isDeploying ||
    deleteDeployment.isPending;

  useEffect(() => {
    if (!isSessionPending && !session?.user) {
      void router.replace("/login");
    }
  }, [isSessionPending, router, session?.user]);

  const handleSignOut = async () => {
    await authClient.signOut();
    void router.replace("/login");
  };

  if (isSessionPending && !session?.user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans text-zinc-600">
        Loading...
      </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-zinc-50 px-6 py-10 font-sans text-zinc-900">
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-10">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              mini-dokploy
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Signed in as {session.user.email}
            </p>
          </div>
          <button
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            type="button"
            onClick={() => void handleSignOut()}
          >
            Sign out
          </button>
        </header>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-medium">New Deployment</h2>

          <form className="mt-4 flex flex-col gap-4" onSubmit={handleDeploy}>
            <label className="flex flex-col gap-1">
              <span className="text-sm text-zinc-600">Repo URL</span>
              <input
                className="rounded-lg border border-zinc-300 px-3 py-2"
                type="url"
                required
                value={repoUrl}
                onChange={(event) => setRepoUrl(event.target.value)}
                placeholder="https://github.com/user/repo"
                disabled={isBusy}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-sm text-zinc-600">Dockerfile Path</span>
              <input
                className="rounded-lg border border-zinc-300 px-3 py-2"
                required
                value={dockerfilePath}
                onChange={(event) => setDockerfilePath(event.target.value)}
                disabled={isBusy}
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-sm text-zinc-600">Port</span>
              <input
                className="rounded-lg border border-zinc-300 px-3 py-2"
                type="number"
                min={1}
                required
                value={port}
                onChange={(event) => setPort(event.target.value)}
                disabled={isBusy}
              />
              <span className="text-xs text-zinc-500">
                Container port Traefik forwards to. Defaults to 80; overridden
                automatically when the Dockerfile has an EXPOSE directive.
              </span>
            </label>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-zinc-600">
                  Custom Docker Labels (optional)
                </span>
                <button
                  className="text-sm text-zinc-700 hover:text-zinc-900"
                  type="button"
                  onClick={addLabelRow}
                  disabled={isBusy}
                >
                  + Add label
                </button>
              </div>
              <p className="text-xs text-zinc-500">
                Merged with Traefik labels. Keys starting with{" "}
                <code className="rounded bg-zinc-100 px-1">traefik.</code> are
                reserved.
              </p>
              {customLabels.map((label, index) => (
                <div key={index} className="flex gap-2">
                  <input
                    className="w-1/2 rounded-lg border border-zinc-300 px-3 py-2"
                    placeholder="com.example.team"
                    value={label.key}
                    onChange={(event) =>
                      updateLabelRow(index, "key", event.target.value)
                    }
                    disabled={isBusy}
                  />
                  <input
                    className="w-1/2 rounded-lg border border-zinc-300 px-3 py-2"
                    placeholder="platform"
                    value={label.value}
                    onChange={(event) =>
                      updateLabelRow(index, "value", event.target.value)
                    }
                    disabled={isBusy}
                  />
                  <button
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                    type="button"
                    onClick={() => removeLabelRow(index)}
                    disabled={isBusy}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div>
              <button
                className="rounded-lg bg-zinc-900 px-4 py-2 text-white disabled:opacity-50"
                type="submit"
                disabled={isBusy}
              >
                {createDeployment.isPending ? "Deploying..." : "Deploy"}
              </button>
            </div>
          </form>

          {createDeployment.error && (
            <p className="mt-3 text-sm text-red-600">
              {createDeployment.error.message}
            </p>
          )}
        </section>

        {activeJobId && (
          <DeploymentLogPanel
            jobId={activeJobId}
            title={logTitle}
            isRunning={isDeploying}
            onDismiss={dismissLogPanel}
          />
        )}

        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-medium">Deployments</h2>
            {canShowLastLogs && (
              <button
                className="text-sm text-blue-600 hover:text-blue-700 hover:underline"
                type="button"
                onClick={showLastLogs}
              >
                Show last deploy logs
              </button>
            )}
          </div>

          {isLoading ? (
            <p className="mt-4 text-zinc-600">Loading...</p>
          ) : deployments?.length ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-600">
                    <th className="py-3 pr-4 font-medium">Name</th>
                    <th className="py-3 pr-4 font-medium">Status</th>
                    <th className="py-3 pr-4 font-medium">URL</th>
                    <th className="py-3 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {deployments.map((deployment) => {
                    const url = deploymentUrl(deployment.subdomain);
                    const customLabelCount = parseLabelCount(
                      deployment.customLabels,
                    );
                    const deploymentJobId = deploymentLogStore.getJobForDeployment(
                      deployment.id,
                    );
                    const canViewLogs =
                      deploymentJobId &&
                      deploymentLogStore.hasLogs(deploymentJobId);

                    return (
                      <tr
                        key={deployment.id}
                        className="border-b border-zinc-100 last:border-0"
                      >
                        <td className="py-4 pr-4 align-top">
                          <p className="font-medium text-zinc-900">
                            {deploymentName(deployment.subdomain)}
                          </p>
                          <p className="mt-1 text-xs text-zinc-500">
                            {formatCreatedDate(deployment.createdAt)}
                          </p>
                          {customLabelCount > 0 && (
                            <p className="mt-1 text-xs text-zinc-500">
                              {customLabelCount} custom label
                              {customLabelCount === 1 ? "" : "s"}
                            </p>
                          )}
                        </td>
                        <td className="py-4 pr-4 align-top">
                          <StatusBadge status={deployment.status} />
                        </td>
                        <td className="py-4 pr-4 align-top">
                          <a
                            className="font-medium text-blue-600 hover:text-blue-700 hover:underline"
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Open
                          </a>
                          <p className="mt-1 max-w-[220px] truncate text-xs text-zinc-500">
                            {url}
                          </p>
                        </td>
                        <td className="py-4 align-top">
                          <div className="flex flex-wrap gap-2">
                            {canViewLogs && (
                              <button
                                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-50"
                                disabled={isBusy}
                                onClick={() =>
                                  showLogsForDeployment(
                                    deployment.id,
                                    deployment.subdomain,
                                  )
                                }
                              >
                                Logs
                              </button>
                            )}
                            <button
                              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-50"
                              disabled={isBusy}
                              onClick={() => void handleRedeploy(deployment.id)}
                            >
                              Redeploy
                            </button>
                            <button
                              className="rounded-lg border border-red-300 px-3 py-1.5 text-sm text-red-700 disabled:opacity-50"
                              disabled={isBusy}
                              onClick={() =>
                                deleteDeployment.mutate({ id: deployment.id })
                              }
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-zinc-600">No deployments yet.</p>
          )}
        </section>
      </main>
    </div>
  );
}
