import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { CONTENT_SECURITY_POLICY, refusal } from "./guard.ts";
import { productHandler, type Code } from "./product-files.ts";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json",
};

export function serve(appDir: string, productDir: string, port: number, code?: Code, embeds = false): Promise<Server> {
  const handleProduct = productHandler(productDir, code);
  const csp = CONTENT_SECURITY_POLICY(embeds);
  const server = createServer(async (request, response) => {
    const address = server.address();
    const refused = refusal(request, typeof address === "object" && address ? address.port : undefined);
    if (refused) {
      response.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" }).end(refused);
      return;
    }
    response.setHeader("Content-Security-Policy", csp);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "no-referrer");
    if (request.url === "/@product/embeds") {
      response.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(JSON.stringify(embeds));
      return;
    }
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
