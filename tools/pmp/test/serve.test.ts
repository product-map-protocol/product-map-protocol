import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { serve } from "../src/serve.ts";

const EXAMPLE = new URL("../../../examples/timed-tickets/", import.meta.url).pathname;
const root = mkdtempSync(join(tmpdir(), "pmp-serve-"));
const product = join(root, "product");
const app = join(root, "app");
let server: Server;
let port: number;

beforeAll(async () => {
  cpSync(EXAMPLE, product, { recursive: true });
  mkdirSync(app);
  writeFileSync(join(app, "index.html"), "<!doctype html><title>app</title>");
  server = await serve(app, product, 0);
  port = (server.address() as AddressInfo).port;
});

afterAll(() => server.close());

interface Reply {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  text: string;
}

function send(method: string, path: string, headers: Record<string, string> = {}, body?: string): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const outgoing = request(
      { host: "127.0.0.1", port, method, path, headers: { Host: `127.0.0.1:${port}`, ...headers } },
      (response) => {
        let text = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => (text += chunk));
        response.on("end", () => resolve({ status: response.statusCode!, headers: response.headers, text }));
      },
    );
    outgoing.on("error", reject);
    outgoing.end(body);
  });
}

const own = () => ({ "X-PMP-Request": "1", Origin: `http://127.0.0.1:${port}` });
const json = { "Content-Type": "application/json" };
const confirmation = JSON.stringify({
  subjects: [{ id: "checkout/apply-voucher", intent: "The visitor can take a voucher off the total.", links: [] }],
  bump: "minor",
});
const specs = () =>
  readFileSync(join(product, "product.spec.yaml"), "utf8") + readFileSync(join(product, "checkout.spec.yaml"), "utf8");

test("a request for a foreign Host is refused, so DNS rebinding reads nothing", async () => {
  expect((await send("GET", "/@product", { Host: "evil.example" })).status).toBe(403);
  expect((await send("GET", "/", { Host: `evil.example:${port}` })).status).toBe(403);
  expect((await send("GET", "/", { Host: "localhost" })).status).toBe(403);
});

test("localhost, 127.0.0.1 and [::1] with the bound port are served", async () => {
  for (const host of [`localhost:${port}`, `127.0.0.1:${port}`, `[::1]:${port}`]) {
    expect((await send("GET", "/@product", { Host: host })).status).toBe(200);
  }
});

test("a cross-origin confirm is refused and changes no file", async () => {
  const before = specs();
  const reply = await send(
    "POST",
    "/@product/confirm",
    { ...own(), ...json, Origin: "https://evil.example" },
    confirmation,
  );
  expect(reply.status).toBe(403);
  expect(specs()).toBe(before);
});

test("a write without the X-PMP-Request header is refused and changes no file", async () => {
  const before = specs();
  const { "X-PMP-Request": _, ...noHeader } = own();
  expect((await send("POST", "/@product/confirm", { ...noHeader, ...json }, confirmation)).status).toBe(403);
  expect((await send("PUT", "/@product/drafts/sneaky", noHeader, "x: 1")).status).toBe(403);
  expect((await send("DELETE", "/@product/drafts/sneaky", noHeader)).status).toBe(403);
  expect(existsSync(join(product, "drafts", "sneaky.draft.yaml"))).toBe(false);
  expect(specs()).toBe(before);
});

test("confirm needs a JSON content type", async () => {
  const before = specs();
  expect(
    (await send("POST", "/@product/confirm", { ...own(), "Content-Type": "text/plain" }, confirmation)).status,
  ).toBe(415);
  expect(specs()).toBe(before);
});

test("the viewer's own writes still work", async () => {
  expect((await send("PUT", "/@product/drafts/mine", own(), "name: mine\n")).status).toBe(204);
  expect((await send("GET", "/@product/drafts", { Host: `localhost:${port}` })).text).toContain("mine");
  expect((await send("DELETE", "/@product/drafts/mine", own())).status).toBe(204);
  expect((await send("POST", "/@product/confirm", { ...own(), ...json }, confirmation)).status).toBe(204);
  expect(specs()).toContain("apply-voucher");
});

test("pages carry a Content-Security-Policy that allows nothing off this computer", async () => {
  const csp = String((await send("GET", "/")).headers["content-security-policy"]);
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("frame-src 'none'");
  expect(csp).not.toContain("https:");
  expect((await send("GET", "/@product/embeds")).text).toBe("false");
});

test("--embeds widens the policy to https and says so", async () => {
  const on = await serve(app, product, 0, undefined, true);
  try {
    const open = (on.address() as AddressInfo).port;
    const reply = await new Promise<string>((resolve) =>
      request({ host: "127.0.0.1", port: open, path: "/@product/embeds" }, (response) => {
        let text = "";
        response.on("data", (chunk: Buffer) => (text += chunk));
        response.on("end", () => resolve(`${text} ${response.headers["content-security-policy"]}`));
      }).end(),
    );
    expect(reply).toContain("true");
    expect(reply).toContain("frame-src https:");
  } finally {
    on.close();
  }
});
