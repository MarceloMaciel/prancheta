import { defineConfig } from "vitest/config";

// Um projeto por pacote TS puro, mais o app (componentes renderizados em texto, sem DOM).
export default defineConfig({
  test: {
    projects: ["packages/*", "apps/app"],
  },
});
