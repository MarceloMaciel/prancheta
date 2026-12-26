import { readFileSync } from "node:fs";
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

describe("fundo das barras do Android", () => {
  const ler = (caminho: string) => readFileSync(new URL(caminho, import.meta.url), "utf8");
  const tokens = ler("../../../design/tokens/tokens.css");
  /** `--cor-fundo` do modo, seguindo a referência à paleta. */
  const fundo = (modo: string) => {
    const bloco = tokens.split(`[data-modo="${modo}"]`)[1] ?? "";
    const paleta = /--cor-fundo:\s*var\((--[\w-]+)\)/.exec(bloco)?.[1];
    return new RegExp(`${paleta}:\\s*(#\\w+)`).exec(tokens)?.[1]?.toLowerCase();
  };
  const nativo = (pasta: string) =>
    /name="fundo">(#\w+)</
      .exec(ler(`../src-tauri/gen/android/app/src/main/res/${pasta}/colors.xml`))?.[1]
      ?.toLowerCase();

  it("é a mesma cor de fundo dos tokens, no claro e no escuro", () => {
    expect(fundo("claro")).toMatch(/^#/);
    expect(nativo("values")).toBe(fundo("claro"));
    expect(nativo("values-night")).toBe(fundo("escuro"));
  });
});
