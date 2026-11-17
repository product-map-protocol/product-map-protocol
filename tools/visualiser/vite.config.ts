import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { productFolder } from "./product-folder.ts";

export default defineConfig({
  base: "./",
  plugins: [react(), productFolder(process.env.PRODUCT, process.env.INIT_CWD ?? process.cwd())],
  build: { chunkSizeWarningLimit: 600 },
  server: { fs: { allow: ["../.."] } },
});
