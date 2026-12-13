import { describe, expect, it } from "vitest";
import { criarGeradorUuidV7, ehUuidV7, timestampDoUuidV7, uuidv7 } from "./uuid";

describe("uuidv7", () => {
  it("tem versão 7, variante RFC e o formato canônico", () => {
    for (let i = 0; i < 100; i++) expect(ehUuidV7(uuidv7())).toBe(true);
  });

  it("grava o timestamp em milissegundos", () => {
    const gerar = criarGeradorUuidV7({ agora: () => 1765584000123 });
    expect(timestampDoUuidV7(gerar())).toBe(1765584000123);
  });

  it("sai em ordem crescente, inclusive no mesmo milissegundo", () => {
    const gerar = criarGeradorUuidV7({ agora: () => 1765584000000 });
    const ids = Array.from({ length: 5000 }, gerar);
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("não volta para trás quando o relógio volta", () => {
    let t = 1765584000500;
    const gerar = criarGeradorUuidV7({ agora: () => t });
    const a = gerar();
    t -= 1000;
    const b = gerar();
    expect(b > a).toBe(true);
  });

  it("ordena por hora entre milissegundos diferentes", () => {
    let t = 1000;
    const gerar = criarGeradorUuidV7({ agora: () => t++ });
    const ids = Array.from({ length: 300 }, gerar);
    expect([...ids].sort()).toEqual(ids);
  });

  it("recusa o que não é UUIDv7", () => {
    expect(ehUuidV7(crypto.randomUUID())).toBe(false);
    expect(() => timestampDoUuidV7("xyz")).toThrow();
  });
});
