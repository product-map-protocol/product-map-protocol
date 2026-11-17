import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { productFolder } from "./src/product-files.ts";

const product = process.env.PRODUCT && resolve(process.env.INIT_CWD ?? process.cwd(), process.env.PRODUCT);

export default defineConfig({
  base: "./",
  plugins: [react(), productFolder(product)],
  build: { outDir: "dist/app", chunkSizeWarningLimit: 600 },
  server: { fs: { allow: ["../.."] } },
});
