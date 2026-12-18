import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    name: "dominio",
    environment: "node",
    // Fuso com horário de verão, para os testes de data local (recorrência) pegarem a virada.
    env: { TZ: "America/New_York" },
  },
});
