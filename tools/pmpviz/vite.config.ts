import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { productFolder } from "./src/product-files.ts";

const from = process.env.INIT_CWD ?? process.cwd();
const product = process.env.PRODUCT && resolve(from, process.env.PRODUCT);
const code = process.env.PRODUCT_CODE ? { folder: resolve(from, process.env.PRODUCT_CODE), base: from } : undefined;

export default defineConfig({
  base: "./",
  plugins: [react(), productFolder(product, code)],
  build: { outDir: "dist/app", chunkSizeWarningLimit: 600 },
  server: { fs: { allow: ["../.."] } },
});
