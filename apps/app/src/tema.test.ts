import { describe, expect, it } from "vitest";
import { resolverAparencia, TEMA_PADRAO } from "./tema";

describe("resolverAparencia", () => {
  it("primeiro uso: Elétrico, com o modo do sistema", () => {
    expect(resolverAparencia(null, null, false)).toEqual({ tema: TEMA_PADRAO, modo: "claro" });
    expect(resolverAparencia(null, null, true)).toEqual({ tema: "eletrico", modo: "escuro" });
  });

  it("modo fixo vence o sistema", () => {
    expect(resolverAparencia("eletrico", "claro", true).modo).toBe("claro");
    expect(resolverAparencia("eletrico", "escuro", false).modo).toBe("escuro");
  });

  it("tema sem tokens ainda, ou desconhecido, vira o padrão", () => {
    expect(resolverAparencia("mare", null, false).tema).toBe("eletrico");
    expect(resolverAparencia("neon", "roxo", false)).toEqual({ tema: "eletrico", modo: "claro" });
  });
});
