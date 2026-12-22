import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { centralAssets } from "./web-assets.ts";

// El servidor compara Origin con el host y puerto que abrió el navegador.
const backend = { target: "http://127.0.0.1:2567", changeOrigin: false };

export default defineConfig({
  plugins: [react(), centralAssets],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": backend,
      "/health": backend,
      "/realtime": {
        ...backend,
        ws: true,
        rewrite: (p) => p.replace(/^\/realtime/, ""),
      },
    },
  },
  build: { chunkSizeWarningLimit: 1600 },
});
