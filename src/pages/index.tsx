import { FormEvent, useState } from "react";

type Deployment = {
  id: string;
  name: string;
  repoUrl: string;
  dockerfilePath: string;
  port: number;
};

const INITIAL_DEPLOYMENTS: Deployment[] = [
  {
    id: "deployment-1",
    name: "deployment-1",
    repoUrl: "https://github.com/example/app-one",
    dockerfilePath: "Dockerfile",
    port: 3000,
  },
  {
    id: "deployment-2",
    name: "deployment-2",
    repoUrl: "https://github.com/example/app-two",
    dockerfilePath: "./docker/Dockerfile",
    port: 8080,
  },
];

export default function Home() {
  const [deployments, setDeployments] =
    useState<Deployment[]>(INITIAL_DEPLOYMENTS);

  const [repoUrl, setRepoUrl] = useState("");
  const [dockerfilePath, setDockerfilePath] = useState("Dockerfile");
  const [port, setPort] = useState("3000");

  const handleDeploy = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const nextIndex = deployments.length + 1;
    const name = `deployment-${nextIndex}`;

    setDeployments((current) => [
      ...current,
      {
        id: name,
        name,
        repoUrl,
        dockerfilePath,
        port: Number(port),
      },
    ]);

    setRepoUrl("");
    setDockerfilePath("Dockerfile");
    setPort("3000");
  };

  return (
    <div className="min-h-screen bg-zinc-50 px-6 py-10 font-sans text-zinc-900">
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-10">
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
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-sm text-zinc-600">Dockerfile Path</span>
              <input
                className="rounded-lg border border-zinc-300 px-3 py-2"
                required
                value={dockerfilePath}
                onChange={(event) => setDockerfilePath(event.target.value)}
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
              />
            </label>

            <div>
              <button
                className="rounded-lg bg-zinc-900 px-4 py-2 text-white"
                type="submit"
              >
                Deploy
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-medium">Deployments</h2>

          <ul className="mt-4 divide-y divide-zinc-200">
            {deployments.map((deployment) => (
              <li key={deployment.id} className="py-4">
                <p className="font-medium">{deployment.name}</p>
                <p className="mt-1 text-sm text-zinc-600">{deployment.repoUrl}</p>
                <p className="text-sm text-zinc-500">
                  {deployment.dockerfilePath} · port {deployment.port}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
