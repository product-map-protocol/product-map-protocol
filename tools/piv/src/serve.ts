import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { productHandler, type Code } from "./product-files.ts";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

export function serve(appDir: string, productDir: string, port: number, code?: Code): Promise<Server> {
  const handleProduct = productHandler(productDir, code);
  const server = createServer(async (request, response) => {
    if (await handleProduct(request, response)) return;
    const path = normalize(decodeURIComponent((request.url ?? "/").split("?")[0]!));
    let file = join(appDir, path);
    if (!file.startsWith(appDir + sep) && file !== appDir) {
      response.writeHead(404).end();
      return;
    }
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(appDir, "index.html");
    response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
    createReadStream(file).pipe(response);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}
