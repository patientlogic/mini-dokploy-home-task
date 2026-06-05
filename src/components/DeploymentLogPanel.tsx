import { useEffect, useRef, useState } from "react";
import type { LogLine } from "@/server/logs/log-hub";

function getLogsWebSocketUrl(jobId: string) {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/ws/logs?jobId=${encodeURIComponent(jobId)}`;
}

export function useDeploymentLogs(jobId: string | null) {
  const [lines, setLines] = useState<LogLine[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!jobId) {
      setIsConnected(false);
      return;
    }

    setLines([]);

    const socket = new WebSocket(getLogsWebSocketUrl(jobId));
    socketRef.current = socket;

    socket.onopen = () => {
      setIsConnected(true);
    };

    socket.onmessage = (event) => {
      const line = JSON.parse(event.data as string) as LogLine;
      setLines((current) => [...current, line]);
    };

    socket.onclose = () => {
      setIsConnected(false);
    };

    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [jobId]);

  return { lines, isConnected };
}

type DeploymentLogPanelProps = {
  jobId: string | null;
  title?: string;
};

export function DeploymentLogPanel({
  jobId,
  title = "Build / deploy logs",
}: DeploymentLogPanelProps) {
  const { lines, isConnected } = useDeploymentLogs(jobId);
  const containerRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [lines]);

  if (!jobId) {
    return null;
  }

  return (
    <section className="rounded-xl border border-zinc-200 bg-zinc-950 p-4 text-zinc-100 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium">{title}</h3>
        <span className="text-xs text-zinc-400">
          {isConnected ? "Live" : "Connecting..."}
        </span>
      </div>

      <pre
        ref={containerRef}
        className="max-h-80 overflow-auto rounded-lg bg-black/40 p-3 font-mono text-xs leading-5"
      >
        {lines.length ? (
          lines.map((line, index) => (
            <div
              key={`${line.ts}-${index}`}
              className={line.level === "error" ? "text-red-400" : undefined}
            >
              [{line.phase}] {line.message}
            </div>
          ))
        ) : (
          <span className="text-zinc-500">Waiting for logs...</span>
        )}
      </pre>
    </section>
  );
}
