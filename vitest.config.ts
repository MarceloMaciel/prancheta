import { defineConfig } from "vitest/config";

// Um projeto por pacote TS puro; o app entra quando tiver lógica própria para testar.
export default defineConfig({
  test: {
    projects: ["packages/*"],
  },
});
