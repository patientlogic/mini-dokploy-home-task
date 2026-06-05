# mini-dokploy

A minimal self-hosted deployment platform. Point it at a Git repo, and it clones the code, builds a Docker image, and deploys the app to Docker Swarm behind Traefik with a public URL.

## Architecture

```
Browser
   │
   ▼
Next.js UI ──► tRPC API ──► Deployment Service
                               │
                    ┌──────────┼──────────┐
                    ▼          ▼          ▼
               GitService  DockerService  Drizzle / SQLite
                    │          │
                    ▼          ▼
              workspace/   Docker Engine
                           (clone → build → swarm create)
                                │
                                ▼
                           Traefik (port 80)
                                │
                                ▼
                    app-xxxxxx.127.0.0.1.sslip.io
```

### Stack

| Layer | Technology |
|-------|------------|
| Frontend | **Next.js** (Pages Router) |
| API | **tRPC** + Zod |
| Database | **Drizzle ORM** + **SQLite** |
| Orchestration | **Docker Swarm** |
| Reverse proxy | **Traefik v3** (Swarm provider) |
| Git | simple-git |
| Shell | execa (`docker`, `git`) |

### Deployment flow

1. **Clone** — repo is cloned into `data/workspace/{deployment-id}`
2. **Build** — `docker build -t mini-dokploy/{slug} ...`
3. **Deploy** — `docker service create` on `traefik-public` with Traefik labels
4. **Save** — row inserted into SQLite with status `READY` and subdomain `app-{id}.127.0.0.1.sslip.io`

Redeploy removes the swarm service, then repeats clone → build → create with the **same subdomain and service name**. Delete runs `docker service rm` and removes the DB row.

### Project layout

```
src/
  pages/              Next.js UI + /api/trpc
  server/
    api/                tRPC routers (thin handlers)
    services/           deployment, docker, git
    db/                 Drizzle schema + migrations
    lib/                subdomain helper, paths
infra/traefik/          Traefik static config (reference)
drizzle/                SQL migrations
scripts/                integration test scripts
Dockerfile              production image (standalone Next.js)
docker-compose.yml      Traefik + mini-dokploy
.env.example            Better Auth environment variables
```

Business logic lives in `src/server/services/`. tRPC handlers validate input and delegate — they do not call Docker or Git directly.

## Prerequisites

- Node.js 22+
- Docker Desktop (or Docker Engine) with **Swarm** enabled
- Git

Copy environment variables before starting the app:

```bash
cp .env.example .env.local
```

Set `BETTER_AUTH_SECRET` to a long random string.

## Quick start (local dev)

```bash
# 1. Install dependencies
npm install

# 2. Initialize Swarm (once)
docker swarm init

# 3. Create overlay network (once)
docker network create -d overlay --attachable traefik-public

# 4. Start Traefik
docker compose up -d traefik

# 5. Run migrations
npm run migrate

# 6. Start the app
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account, then deploy apps. Each user only sees their own deployments.

## Authentication

Better Auth provides email/password sign-up and sign-in at `/login`. Deployment APIs require a valid session cookie; tRPC returns `UNAUTHORIZED` without one.

## Run with Docker

The app needs access to the Docker socket to create swarm services:

```bash
docker compose up -d --build
```

This starts Traefik on port **80** and mini-dokploy on port **3000**. The compose file mounts:

```yaml
volumes:
  - /var/run/docker.sock:/var/run/docker.sock
  - mini-dokploy-data:/app/data
```

Without the Docker socket mount, the app cannot build images or create swarm services.

## Integration tests

```bash
npm run test:git-clone       # clone vercel/next.js
npm run test:docker-build    # build traefik/whoami image
npm run test:docker-deploy   # deploy via swarm + verify URL
```

## Tradeoffs

This project prioritizes simplicity and learning over production hardening.

| Decision | Rationale |
|----------|-----------|
| **Synchronous deployments** | Create/redeploy block the tRPC request until clone, build, and deploy finish. Simple to reason about; no background worker needed. |
| **No queue system** | No Redis, Bull, or job table. A long build ties up the HTTP connection and one server process. |
| **Local image storage only** | Images are tagged `mini-dokploy/{slug}` on the local Docker daemon. No push to Docker Hub, GHCR, or a private registry. |
| **No rollback support** | Redeploy rebuilds from the latest clone; there is no immutable release history or one-click revert to a previous image digest. |
| **SQLite** | Zero-config persistence, fine for a single-node demo. Not ideal for multi-instance or high write concurrency. |
| **sslip.io subdomains** | `app-{id}.127.0.0.1.sslip.io` resolves to localhost — great for local demos, not real DNS. |
| **Docker socket in container** | Required for the control plane to manage swarm services. Powerful and convenient; treat the container as a trusted admin process. |

## Future work

- **Deployment logs** — stream build output and container logs in the UI
- **Rollback** — keep image history and redeploy a previous digest
- **Registry support** — push images to GHCR/Docker Hub and pull on worker nodes
- **Async job queue** — decouple API responses from long-running builds
- **Multi-node Swarm** — ensure build contexts and images are available on all nodes
- **Real DNS / TLS** — Let's Encrypt via Traefik instead of sslip.io

## AI usage

Transparency about where AI helped and where it did not.

### Used ChatGPT for

- Architecture brainstorming (control plane vs data plane, service layer shape)
- Docker Swarm examples (`docker service create`, network setup)
- Traefik label syntax (v3 Swarm provider migration from `swarmMode`)

### Did not use AI for

- Final implementation (TypeScript services, tRPC routers, UI)
- Debugging (Traefik v3 provider errors, Windows Docker path issues, execa/tsx compatibility)
- Schema design (Drizzle `deployments` table, migrations)

## License

Private / educational project.
