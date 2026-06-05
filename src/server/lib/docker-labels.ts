export type DockerLabel = {
  key: string;
  value: string;
};

const TRAEFIK_LABEL_PREFIX = "traefik.";

export function normalizeCustomLabels(labels: DockerLabel[]): DockerLabel[] {
  const normalized: DockerLabel[] = [];

  for (const label of labels) {
    const key = label.key.trim();
    const value = label.value.trim();

    if (!key) {
      continue;
    }

    if (key.startsWith(TRAEFIK_LABEL_PREFIX)) {
      throw new Error(
        `Custom label "${key}" is reserved. Traefik labels are generated automatically.`,
      );
    }

    if (normalized.some((entry) => entry.key === key)) {
      throw new Error(`Duplicate custom label key "${key}".`);
    }

    normalized.push({ key, value });
  }

  return normalized;
}

export function parseStoredLabels(raw: string | null): DockerLabel[] {
  if (!raw) {
    return [];
  }

  const parsed = JSON.parse(raw) as unknown;

  if (!Array.isArray(parsed)) {
    return [];
  }

  return normalizeCustomLabels(
    parsed.filter(
      (entry): entry is DockerLabel =>
        typeof entry === "object" &&
        entry !== null &&
        "key" in entry &&
        "value" in entry &&
        typeof entry.key === "string" &&
        typeof entry.value === "string",
    ),
  );
}

export function serializeLabels(labels: DockerLabel[]): string {
  return JSON.stringify(labels);
}

export function labelsToDockerArgs(labels: DockerLabel[]): string[] {
  return labels.flatMap((label) => ["--label", `${label.key}=${label.value}`]);
}
