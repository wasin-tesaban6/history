import { defineConfig } from "vite";

export default defineConfig({
  worker: { format: "es" },
  build: {
    target: "es2023",
    chunkSizeWarningLimit: 1600,
    rollupOptions: { input: { main: "index.html", sources: "sources.html" } },
  },
});
