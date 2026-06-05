import { parse } from "node:url";
import { createServer } from "node:http";
import next from "next";
import { WebSocketServer } from "ws";
import { logHub } from "./src/server/logs/log-hub";

const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME ?? "localhost";
const port = Number(process.env.PORT ?? 3000);

async function main() {
  const app = next({ dev, hostname, port });
  const handle = app.getRequestHandler();

  await app.prepare();

  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url ?? "", true);
    void handle(req, res, parsedUrl);
  });

  const wss = new WebSocketServer({ noServer: true });

  wss.on("connection", (ws, request) => {
    const parsedUrl = parse(request.url ?? "", true);
    const jobId = parsedUrl.query.jobId;

    if (typeof jobId !== "string" || !jobId) {
      ws.close();
      return;
    }

    for (const line of logHub.getHistory(jobId)) {
      ws.send(JSON.stringify(line));
    }

    const unsubscribe = logHub.subscribe(jobId, (line) => {
      if (ws.readyState === ws.OPEN) {
        ws.send(JSON.stringify(line));
      }
    });

    ws.on("close", unsubscribe);
  });

  server.on("upgrade", (request, socket, head) => {
    const pathname = parse(request.url ?? "", true).pathname;

    if (pathname === "/api/ws/logs") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
      return;
    }

    socket.destroy();
  });

  server.listen(port, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
  });
}

void main();
