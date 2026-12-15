import { watch } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join, relative, sep } from "node:path";
import type { Plugin } from "vite";
import { confirm } from "./confirm.ts";
import { refusal } from "./guard.ts";

const FILE = /\.(spec|claims|observations)\.ya?ml$/;

export const PRODUCT_ENDPOINT = "/@product";
export const EVENTS_ENDPOINT = "/@product/events";
export const CODE_ENDPOINT = "/@product/code";
export const DRAFTS_ENDPOINT = "/@product/drafts";
export const CONFIRM_ENDPOINT = "/@product/confirm";
const DRAFT_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

async function readDrafts(folder: string): Promise<Record<string, string>> {
  const drafts: Record<string, string> = {};
  const entries = await readdir(folder).catch(() => [] as string[]);
  for (const entry of entries) {
    const name = entry.replace(/\.draft\.yaml$/, "");
    if (name !== entry && DRAFT_NAME.test(name)) drafts[name] = await readFile(join(folder, entry), "utf8");
  }
  return drafts;
}

function body(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let text = "";
    request.setEncoding("utf8");
    request.on("data", (chunk: string) => (text += chunk));
    request.on("end", () => resolve(text));
    request.on("error", reject);
  });
}

const SKIP = new Set(["node_modules", "dist", "build", "coverage"]);

export interface Code {
  folder: string;
  base: string;
}

export async function listCode({ folder, base }: Code): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const inside = relative(folder, path).split(sep);
    if (inside.some((part) => SKIP.has(part) || part.startsWith("."))) continue;
    files.push(relative(base, path).split(sep).join("/"));
  }
  return files.sort();
}

export async function readProduct(root: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !FILE.test(entry.name)) continue;
    const path = join(entry.parentPath, entry.name);
    files[relative(root, path).split(sep).join("/")] = await readFile(path, "utf8");
  }
  return files;
}

export function productHandler(
  root: string,
  code?: Code,
): (request: IncomingMessage, response: ServerResponse) => Promise<boolean> {
  const listeners = new Set<ServerResponse>();
  let served = readProduct(root).then((files) => JSON.stringify(files));
  let timer: NodeJS.Timeout | undefined;
  watch(root, { recursive: true }, (_event, name) => {
    if (!name || !/\.ya?ml$/.test(name)) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const now = JSON.stringify(await readProduct(root));
      if (now === (await served)) return;
      served = Promise.resolve(now);
      for (const listener of listeners) listener.write("data: changed\n\n");
    }, 100);
  });

  return async (request, response) => {
    const path = (request.url ?? "").split("?")[0] ?? "";
    if (path === PRODUCT_ENDPOINT || path.startsWith(`${PRODUCT_ENDPOINT}/`)) {
      const refused = refusal(request);
      if (refused) {
        response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" }).end(refused);
        return true;
      }
    }
    if (path === EVENTS_ENDPOINT) {
      response.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" });
      response.write(": connected\n\n");
      listeners.add(response);
      request.on("close", () => listeners.delete(response));
      return true;
    }
    if (path === CONFIRM_ENDPOINT && request.method === "POST") {
      if (!request.headers["content-type"]?.startsWith("application/json")) {
        response.writeHead(415, { "Content-Type": "text/plain; charset=utf-8" }).end("Send application/json.");
        return true;
      }
      try {
        await confirm(root, JSON.parse(await body(request)));
        response.writeHead(204).end();
      } catch (error) {
        response.writeHead(422, { "Content-Type": "text/plain; charset=utf-8" });
        response.end(error instanceof Error ? error.message : String(error));
      }
      return true;
    }
    if (path === DRAFTS_ENDPOINT || path.startsWith(`${DRAFTS_ENDPOINT}/`)) {
      const drafts = join(root, "drafts");
      const name = path.slice(DRAFTS_ENDPOINT.length + 1);
      if (request.method === "GET" && !name) {
        response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        response.end(JSON.stringify(await readDrafts(drafts)));
        return true;
      }
      if (!DRAFT_NAME.test(name) || (request.method !== "PUT" && request.method !== "DELETE")) {
        response.writeHead(400).end();
        return true;
      }
      const file = join(drafts, `${name}.draft.yaml`);
      if (request.method === "PUT") {
        await mkdir(drafts, { recursive: true });
        await writeFile(file, await body(request));
      } else {
        await rm(file, { force: true });
      }
      response.writeHead(204).end();
      return true;
    }
    if (path === CODE_ENDPOINT) {
      response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(JSON.stringify(code ? await listCode(code) : null));
      return true;
    }
    if (path === PRODUCT_ENDPOINT) {
      response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(JSON.stringify(await readProduct(root)));
      return true;
    }
    return false;
  };
}

export function productFolder(root: string | undefined, code?: Code): Plugin {
  return {
    name: "product-folder",
    configureServer(server) {
      if (!root) return;
      const handle = productHandler(root, code);
      server.middlewares.use((request, response, next) => {
        handle(request, response).then((handled) => handled || next(), next);
      });
      server.config.logger.info(`  Showing the product in ${root}`);
    },
  };
}
