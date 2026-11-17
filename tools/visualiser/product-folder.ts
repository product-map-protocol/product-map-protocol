import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import type { Plugin } from "vite";

const FILE = /\.(spec|claims|observations)\.ya?ml$/;

export const PRODUCT_ENDPOINT = "/@product";

export function productFolder(folder: string | undefined, from: string): Plugin {
  return {
    name: "product-folder",
    configureServer(server) {
      if (!folder) return;
      const root = resolve(from, folder);
      server.watcher.add(root);
      server.watcher.on("all", (_event, path) => {
        if (path.startsWith(root + sep) && FILE.test(path)) server.ws.send({ type: "full-reload" });
      });
      server.middlewares.use(PRODUCT_ENDPOINT, async (_request, response) => {
        const files: Record<string, string> = {};
        for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
          if (!entry.isFile() || !FILE.test(entry.name)) continue;
          const path = join(entry.parentPath, entry.name);
          files[relative(root, path).split(sep).join("/")] = await readFile(path, "utf8");
        }
        response.setHeader("Content-Type", "application/json");
        response.setHeader("Cache-Control", "no-store");
        response.end(JSON.stringify(files));
      });
      server.config.logger.info(`  Showing the product in ${root}`);
    },
  };
}
