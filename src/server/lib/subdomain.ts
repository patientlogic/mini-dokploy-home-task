import { nanoid } from "nanoid";

export function generateSubdomain(): string {
  return `app-${nanoid(6)}.127.0.0.1.sslip.io`;
}

export function subdomainSlug(subdomain: string): string {
  return subdomain.split(".")[0] ?? subdomain;
}
