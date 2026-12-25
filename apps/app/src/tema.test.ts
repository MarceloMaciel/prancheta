import { describe, expect, it } from "vitest";
import { resolverModo } from "./tema";

describe("resolverModo", () => {
  it("primeiro uso segue o sistema", () => {
    expect(resolverModo(null, false)).toBe("claro");
    expect(resolverModo(null, true)).toBe("escuro");
  });

  it("modo fixo vence o sistema", () => {
    expect(resolverModo("claro", true)).toBe("claro");
    expect(resolverModo("escuro", false)).toBe("escuro");
  });

  it("modo desconhecido segue o sistema", () => {
    expect(resolverModo("roxo", false)).toBe("claro");
    expect(resolverModo("roxo", true)).toBe("escuro");
  });
});
