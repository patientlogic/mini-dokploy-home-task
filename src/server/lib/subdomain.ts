import { customAlphabet } from "nanoid";

const deploymentId = customAlphabet(
  "0123456789abcdefghijklmnopqrstuvwxyz",
  6,
);

export function generateSubdomain(): string {
  return `app-${deploymentId()}.127.0.0.1.sslip.io`;
}

export function subdomainSlug(subdomain: string): string {
  return subdomain.split(".")[0] ?? subdomain;
}
