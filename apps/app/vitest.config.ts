import { defineProject } from "vitest/config";

// Testes do app sem navegador: componentes viram HTML com `react-dom/server` (sem dependência nova).
export default defineProject({
  test: {
    name: "app",
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
