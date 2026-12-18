import { describe, expect, it } from "vitest";
import { criarGeradorUuidV7, ehUuidV7, sha1, timestampDoUuidV7, uuidv5, uuidv7 } from "./uuid";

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

describe("uuidv5", () => {
  const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  const ascii = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

  it("SHA-1 confere com vetores conhecidos (bloco único e vários blocos)", () => {
    expect(hex(sha1(ascii("abc")))).toBe("a9993e364706816aba3e25717850c26c9cd0d89d");
    expect(hex(sha1(ascii("a".repeat(1000))))).toBe("291e9a6c66994949b57ba5e650361e98fc36b1ba");
  });

  it("confere com a implementação de referência (Python uuid.uuid5)", () => {
    expect(uuidv5("6ba7b810-9dad-11d1-80b4-00c04fd430c8", "python.org")).toBe(
      "886313e1-3b8a-5372-9b90-0c9aee199e5d",
    );
  });

  it("mesma entrada, mesmo ID; entrada diferente, ID diferente", () => {
    const ns = "6441e667-c35e-4836-bc12-8a30525b173a";
    expect(uuidv5(ns, "x")).toBe(uuidv5(ns, "x"));
    expect(uuidv5(ns, "x")).not.toBe(uuidv5(ns, "y"));
  });

  it("recusa namespace inválido e nome fora do ASCII", () => {
    expect(() => uuidv5("nao-e-uuid", "x")).toThrow(TypeError);
    expect(() => uuidv5("6441e667-c35e-4836-bc12-8a30525b173a", "ação")).toThrow(TypeError);
  });
});
