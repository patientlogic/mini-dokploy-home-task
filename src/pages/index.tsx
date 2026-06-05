import { FormEvent, useState } from "react";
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
  const label = status === "READY" ? "Ready" : status;

  return (
    <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 ring-inset">
      {label}
    </span>
  );
}

export default function Home() {
  const utils = trpc.useUtils();
  const { data: deployments, isLoading } = trpc.deployment.list.useQuery();

  const createDeployment = trpc.deployment.create.useMutation({
    onSuccess: () => {
      void utils.deployment.list.invalidate();
    },
  });

  const redeployDeployment = trpc.deployment.redeploy.useMutation({
    onSuccess: () => {
      void utils.deployment.list.invalidate();
    },
  });

  const deleteDeployment = trpc.deployment.delete.useMutation({
    onSuccess: () => {
      void utils.deployment.list.invalidate();
    },
  });

  const [repoUrl, setRepoUrl] = useState("");
  const [dockerfilePath, setDockerfilePath] = useState("Dockerfile");
  const [port, setPort] = useState("3000");

  const handleDeploy = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    createDeployment.mutate({
      repoUrl,
      dockerfilePath,
      port: Number(port),
    });
  };

  const isBusy =
    createDeployment.isPending ||
    redeployDeployment.isPending ||
    deleteDeployment.isPending;

  return (
    <div className="min-h-screen bg-zinc-50 px-6 py-10 font-sans text-zinc-900">
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-10">
        <header>
          <h1 className="text-3xl font-semibold tracking-tight">
            mini-dokploy
          </h1>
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
            </label>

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

        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-medium">Deployments</h2>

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
                            <button
                              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm disabled:opacity-50"
                              disabled={isBusy}
                              onClick={() =>
                                redeployDeployment.mutate({ id: deployment.id })
                              }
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
