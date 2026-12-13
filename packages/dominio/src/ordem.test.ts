import { describe, expect, it } from "vitest";
import { chaveEntre, ehChaveOrdemValida } from "./ordem";

function checarEntre(a: string | null, b: string | null): string {
  const c = chaveEntre(a, b);
  expect(ehChaveOrdemValida(c)).toBe(true);
  if (a !== null) expect(c > a).toBe(true);
  if (b !== null) expect(c < b).toBe(true);
  return c;
}

describe("chaveEntre", () => {
  it("gera a primeira chave e chaves nas pontas", () => {
    expect(chaveEntre(null, null)).toBe("a0");
    expect(chaveEntre("a0", null)).toBe("a1");
    expect(chaveEntre(null, "a0")).toBe("Zz");
    expect(chaveEntre("a0", "a1")).toBe("a0V");
  });

  it("acrescentar no fim mantém chaves curtas", () => {
    let ultima: string | null = null;
    const chaves: string[] = [];
    for (let i = 0; i < 10_000; i++) {
      ultima = checarEntre(ultima, null);
      chaves.push(ultima);
    }
    expect([...chaves].sort()).toEqual(chaves);
    expect(Math.max(...chaves.map((c) => c.length))).toBeLessThanOrEqual(4);
  });

  it("acrescentar no início mantém a ordem", () => {
    let primeira: string | null = null;
    const chaves: string[] = [];
    for (let i = 0; i < 2000; i++) {
      primeira = checarEntre(null, primeira);
      chaves.unshift(primeira);
    }
    expect([...chaves].sort()).toEqual(chaves);
  });

  it("inserir sempre no mesmo vão continua funcionando", () => {
    const a = chaveEntre(null, null);
    let b = chaveEntre(a, null);
    for (let i = 0; i < 500; i++) b = checarEntre(a, b);
  });

  it("inserções aleatórias preservam a ordem e não repetem", () => {
    const lista: string[] = [];
    let semente = 42;
    const aleatorio = () => {
      semente = (semente * 1103515245 + 12345) % 2 ** 31;
      return semente / 2 ** 31;
    };
    for (let i = 0; i < 3000; i++) {
      const pos = Math.floor(aleatorio() * (lista.length + 1));
      lista.splice(pos, 0, checarEntre(lista[pos - 1] ?? null, lista[pos] ?? null));
    }
    expect([...lista].sort()).toEqual(lista);
    expect(new Set(lista).size).toBe(lista.length);
  });

  it("recusa chaves inválidas ou fora de ordem", () => {
    expect(() => chaveEntre("a1", "a0")).toThrow();
    expect(() => chaveEntre("a0", "a0")).toThrow();
    expect(() => chaveEntre("a10", null)).toThrow(); // parte fracionária terminando em zero
    expect(() => chaveEntre("!", null)).toThrow();
    expect(ehChaveOrdemValida("")).toBe(false);
    expect(ehChaveOrdemValida("b1")).toBe(false); // parte inteira curta demais
  });
});
