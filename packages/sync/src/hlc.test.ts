import { describe, expect, it } from "vitest";
import { compararHlc, criarRelogio, formatarHlc, lerHlc } from "./hlc";

const A = "0193a1b2-0000-7000-8000-00000000000a";
const B = "0193a1b2-0000-7000-8000-00000000000b";

describe("formato do HLC", () => {
  it("ida e volta", () => {
    const hlc = { ms: 1765584000123, contador: 7, aparelhoId: A };
    const texto = formatarHlc(hlc);
    expect(texto).toBe(`001765584000123:00007:${A}`);
    expect(lerHlc(texto)).toEqual(hlc);
  });

  it("ordem de string é a ordem do HLC", () => {
    const t = (ms: number, contador: number, aparelhoId = A) => formatarHlc({ ms, contador, aparelhoId });
    expect(compararHlc(t(9, 0), t(10, 0))).toBeLessThan(0);
    expect(compararHlc(t(10, 9), t(10, 10))).toBeLessThan(0);
    expect(compararHlc(t(10, 1, A), t(10, 1, B))).toBeLessThan(0);
    expect(compararHlc(t(10, 1), t(10, 1))).toBe(0);
  });

  it("recusa valores inválidos", () => {
    expect(() => lerHlc("123:1:x")).toThrow();
    expect(() => formatarHlc({ ms: -1, contador: 0, aparelhoId: A })).toThrow();
    expect(() => formatarHlc({ ms: 1, contador: 0, aparelhoId: "a:b" })).toThrow();
    expect(() => criarRelogio({ aparelhoId: "" })).toThrow();
  });
});

describe("relógio", () => {
  it("segue a hora física quando ela avança", () => {
    let t = 1000;
    const r = criarRelogio({ aparelhoId: A, agora: () => t });
    expect(lerHlc(r.gerar())).toMatchObject({ ms: 1000, contador: 0 });
    t = 2000;
    expect(lerHlc(r.gerar())).toMatchObject({ ms: 2000, contador: 0 });
  });

  it("é estritamente crescente com relógio parado ou voltando", () => {
    let t = 5000;
    const r = criarRelogio({ aparelhoId: A, agora: () => t });
    const emitidos = [r.gerar(), r.gerar()];
    t = 1000; // relógio do sistema voltou
    emitidos.push(r.gerar(), r.gerar());
    expect([...emitidos].sort()).toEqual(emitidos);
    expect(new Set(emitidos).size).toBe(4);
    expect(lerHlc(emitidos[3] as string)).toMatchObject({ ms: 5000, contador: 3 });
  });

  it("depois de receber um HLC adiantado, as alterações locais ficam depois dele", () => {
    const r = criarRelogio({ aparelhoId: A, agora: () => 1000 });
    const remoto = formatarHlc({ ms: 9000, contador: 4, aparelhoId: B });
    const recebido = r.receber(remoto);
    expect(compararHlc(recebido, remoto)).toBeGreaterThan(0);
    const local = r.gerar();
    expect(compararHlc(local, remoto)).toBeGreaterThan(0);
    expect(lerHlc(local)).toMatchObject({ ms: 9000, contador: 6 });
  });

  it("receber um HLC atrasado não faz o relógio voltar", () => {
    const r = criarRelogio({ aparelhoId: A, agora: () => 5000 });
    const antes = r.gerar();
    r.receber(formatarHlc({ ms: 10, contador: 0, aparelhoId: B }));
    expect(compararHlc(r.gerar(), antes)).toBeGreaterThan(0);
  });

  it("causalidade entre dois aparelhos com relógios desajustados", () => {
    const ra = criarRelogio({ aparelhoId: A, agora: () => 10_000 }); // adiantado
    const rb = criarRelogio({ aparelhoId: B, agora: () => 1_000 }); // atrasado
    const ea = ra.gerar();
    rb.receber(ea);
    const eb = rb.gerar(); // B edita depois de ver a edição de A
    expect(compararHlc(eb, ea)).toBeGreaterThan(0);
  });

  it("continua de onde parou ao reabrir o app", () => {
    const r1 = criarRelogio({ aparelhoId: A, agora: () => 5000 });
    r1.gerar();
    const ultimo = r1.gerar();
    expect(r1.ultimo).toBe(ultimo);
    const r2 = criarRelogio({ aparelhoId: A, ultimo, agora: () => 4000 });
    expect(compararHlc(r2.gerar(), ultimo)).toBeGreaterThan(0);
  });
});
