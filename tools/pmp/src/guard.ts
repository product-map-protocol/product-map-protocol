import type { IncomingMessage } from "node:http";

export const REQUEST_HEADER = "x-pmp-request";
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

function local(host: string | undefined, port?: number): boolean {
  if (!host) return false;
  const split = host.lastIndexOf(":");
  const hasPort = split > host.lastIndexOf("]");
  const name = hasPort ? host.slice(0, split) : host;
  return LOCAL.has(name.toLowerCase()) && (port === undefined || (hasPort && host.slice(split + 1) === String(port)));
}

/** Why a request must be refused, or undefined when it may go on. Stops DNS rebinding and cross-site writes. */
export function refusal(request: IncomingMessage, port?: number): string | undefined {
  const host = request.headers.host;
  if (!local(host, port)) return "Host not allowed.";
  const method = request.method ?? "GET";
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return undefined;
  const origin = request.headers.origin;
  if (origin !== undefined && origin !== `http://${host}`) return "Cross-origin request refused.";
  if (request.headers[REQUEST_HEADER] !== "1") return `Missing ${REQUEST_HEADER} header.`;
  return undefined;
}

export const CONTENT_SECURITY_POLICY = (embeds: boolean) =>
  [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${embeds ? " https:" : ""}`,
    `frame-src ${embeds ? "https:" : "'none'"}`,
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
