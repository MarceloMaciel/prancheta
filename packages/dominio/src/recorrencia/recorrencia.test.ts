import { describe, expect, it } from "vitest";
import { ErroDominio } from "../erros";
import { proximaDataFixa } from "./data-fixa";
import { dataLocalDe, diaDaSemana, diaNoMes, ehDataLocal, somarDias } from "./data-local";
import { type RecorrenciaDataFixa, type RegraDataFixa, validarRecorrencia } from "./formato";

const fixa = (regra: RegraDataFixa, extra: Partial<RecorrenciaDataFixa> = {}): RecorrenciaDataFixa => ({
  tipo: "data_fixa",
  inicio: "2026-01-01",
  regra,
  ...extra,
});

describe("datas locais", () => {
  it("reconhece datas válidas", () => {
    expect(ehDataLocal("2028-02-29")).toBe(true);
    expect(ehDataLocal("2026-02-29")).toBe(false);
    expect(ehDataLocal("2026-04-31")).toBe(false);
    expect(ehDataLocal("2026-1-01")).toBe(false);
    expect(ehDataLocal(20260101)).toBe(false);
  });

  it("soma dias atravessando mês, ano e horário de verão", () => {
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(somarDias("2028-02-28", 1)).toBe("2028-02-29");
    expect(somarDias("2026-03-08", 1)).toBe("2026-03-09"); // verão nos EUA
    expect(somarDias("2026-10-25", -1)).toBe("2026-10-24"); // fim do verão na Europa
  });

  it("dia da semana ISO (segunda = 1)", () => {
    expect(diaDaSemana("2026-12-14")).toBe(1);
    expect(diaDaSemana("2026-12-20")).toBe(7);
  });

  it("dia N em mês curto vira o último dia", () => {
    expect(diaNoMes(2026, 4, 31)).toBe("2026-04-30");
    expect(diaNoMes(2026, 2, 29)).toBe("2026-02-28");
    expect(diaNoMes(2028, 2, 29)).toBe("2028-02-29");
  });

  it("data local de um instante segue o fuso do aparelho (TZ do teste: America/New_York)", () => {
    // 2026-03-08 é o dia em que começa o horário de verão em Nova York.
    expect(dataLocalDe(Date.UTC(2026, 2, 8, 4, 59))).toBe("2026-03-07"); // 23:59 EST
    expect(dataLocalDe(Date.UTC(2026, 2, 8, 5, 0))).toBe("2026-03-08"); // 00:00 EST
    expect(dataLocalDe(Date.UTC(2026, 2, 9, 3, 59))).toBe("2026-03-08"); // 23:59 EDT
    expect(dataLocalDe(Date.UTC(2026, 2, 9, 4, 0))).toBe("2026-03-09"); // 00:00 EDT
  });
});

describe("validarRecorrencia", () => {
  it("aceita os três tipos e devolve só os campos conhecidos", () => {
    expect(validarRecorrencia({ tipo: "frequencia", meta: 5, periodo: "semana", extra: 1 })).toEqual({
      tipo: "frequencia",
      meta: 5,
      periodo: "semana",
    });
    expect(validarRecorrencia({ tipo: "apos_conclusao", intervalo: 3, unidade: "mes" })).toEqual({
      tipo: "apos_conclusao",
      intervalo: 3,
      unidade: "mes",
    });
    expect(validarRecorrencia(fixa({ freq: "mensal", dia: 10 }))).toEqual(fixa({ freq: "mensal", dia: 10 }));
  });

  it("normaliza os dias da semana (sem repetição, em ordem)", () => {
    expect(validarRecorrencia(fixa({ freq: "semanal", dias: [5, 1, 5, 3] as never }))).toMatchObject({
      regra: { freq: "semanal", dias: [1, 3, 5] },
    });
  });

  it("aceita término e horários reservados para a A4.8", () => {
    const rec = validarRecorrencia(
      fixa({ freq: "diaria" }, { termino: { ate: "2026-01-07" }, horarios: { lista: ["20:00", "08:00"] } }),
    );
    expect(rec).toMatchObject({ termino: { ate: "2026-01-07" }, horarios: { lista: ["08:00", "20:00"] } });
    expect(
      validarRecorrencia(fixa({ freq: "diaria" }, { horarios: { aCadaHoras: 8, primeiro: "08:00" } })),
    ).toMatchObject({ horarios: { aCadaHoras: 8, primeiro: "08:00" } });
  });

  it.each([
    ["nulo", null],
    ["lista", []],
    ["tipo desconhecido", { tipo: "semanal" }],
    ["meta zero", { tipo: "frequencia", meta: 0, periodo: "semana" }],
    ["período inválido", { tipo: "frequencia", meta: 3, periodo: "ano" }],
    ["intervalo fracionário", { tipo: "apos_conclusao", intervalo: 1.5, unidade: "dia" }],
    ["unidade inválida", { tipo: "apos_conclusao", intervalo: 1, unidade: "hora" }],
    ["sem início", { tipo: "data_fixa", regra: { freq: "diaria" } }],
    ["início inválido", fixa({ freq: "diaria" }, { inicio: "2026-02-30" })],
    ["semanal sem dias", fixa({ freq: "semanal", dias: [] })],
    ["dia da semana 0", fixa({ freq: "semanal", dias: [0 as never] })],
    ["mensal dia 32", fixa({ freq: "mensal", dia: 32 })],
    ["anual 30/fev", fixa({ freq: "anual", mes: 2, dia: 30 })],
    ["anual mês 13", fixa({ freq: "anual", mes: 13, dia: 1 })],
    [
      "término com vezes e data",
      fixa({ freq: "diaria" }, { termino: { vezes: 3, ate: "2026-02-01" } as never }),
    ],
    ["término vazio", fixa({ freq: "diaria" }, { termino: {} as never })],
    ["término antes do início", fixa({ freq: "diaria" }, { termino: { ate: "2025-12-31" } })],
    ["vezes zero", fixa({ freq: "diaria" }, { termino: { vezes: 0 } })],
    ["horário inválido", fixa({ freq: "diaria" }, { horarios: { lista: ["24:00"] } })],
    ["horários vazios", fixa({ freq: "diaria" }, { horarios: { lista: [] } })],
    [
      "vezes com horários",
      fixa({ freq: "diaria" }, { termino: { vezes: 21 }, horarios: { lista: ["08:00"] } }),
    ],
  ])("recusa %s", (_, valor) => {
    expect(() => validarRecorrencia(valor)).toThrow(ErroDominio);
  });
});

describe("proximaDataFixa", () => {
  it("diária: o próprio dia", () => {
    expect(proximaDataFixa(fixa({ freq: "diaria" }), "2026-12-17")).toBe("2026-12-17");
  });

  it("semanal com dias: o próximo dia marcado, inclusive hoje", () => {
    const segQuaSex = fixa({ freq: "semanal", dias: [1, 3, 5] });
    expect(proximaDataFixa(segQuaSex, "2026-12-14")).toBe("2026-12-14"); // segunda
    expect(proximaDataFixa(segQuaSex, "2026-12-15")).toBe("2026-12-16"); // terça → quarta
    expect(proximaDataFixa(segQuaSex, "2026-12-19")).toBe("2026-12-21"); // sábado → segunda
  });

  it("mensal dia 10: este mês ou o próximo, atravessando o ano", () => {
    const dia10 = fixa({ freq: "mensal", dia: 10 });
    expect(proximaDataFixa(dia10, "2026-12-10")).toBe("2026-12-10");
    expect(proximaDataFixa(dia10, "2026-12-11")).toBe("2027-01-10");
  });

  it("mensal dia 31 em mês curto cai no último dia, sem pular o mês", () => {
    const dia31 = fixa({ freq: "mensal", dia: 31 });
    expect(proximaDataFixa(dia31, "2027-02-01")).toBe("2027-02-28");
    expect(proximaDataFixa(dia31, "2028-02-01")).toBe("2028-02-29");
    expect(proximaDataFixa(dia31, "2026-04-15")).toBe("2026-04-30");
    expect(proximaDataFixa(dia31, "2026-05-01")).toBe("2026-05-31");
  });

  it("mensal último dia", () => {
    const ultimo = fixa({ freq: "mensal", dia: "ultimo" });
    expect(proximaDataFixa(ultimo, "2026-02-01")).toBe("2026-02-28");
    expect(proximaDataFixa(ultimo, "2026-03-01")).toBe("2026-03-31");
  });

  it("anual, com 29/fev caindo em 28/fev nos anos comuns", () => {
    const aniversario = fixa({ freq: "anual", mes: 3, dia: 15 });
    expect(proximaDataFixa(aniversario, "2026-03-15")).toBe("2026-03-15");
    expect(proximaDataFixa(aniversario, "2026-03-16")).toBe("2027-03-15");
    const bissexto = fixa({ freq: "anual", mes: 2, dia: 29 });
    expect(proximaDataFixa(bissexto, "2026-01-01")).toBe("2026-02-28");
    expect(proximaDataFixa(bissexto, "2027-03-01")).toBe("2028-02-29");
  });

  it("não começa antes do início", () => {
    const rec = fixa({ freq: "mensal", dia: 10 }, { inicio: "2027-03-01" });
    expect(proximaDataFixa(rec, "2026-12-17")).toBe("2027-03-10");
  });

  it("término por data (inclusive)", () => {
    const rec = fixa({ freq: "diaria" }, { inicio: "2026-12-17", termino: { ate: "2026-12-23" } });
    expect(proximaDataFixa(rec, "2026-12-23")).toBe("2026-12-23");
    expect(proximaDataFixa(rec, "2026-12-24")).toBeNull();
  });

  it("término por número de vezes, contado a partir do início", () => {
    // Toda segunda a partir de quarta 2026-12-16: 21/12, 28/12, 04/01.
    const rec = fixa({ freq: "semanal", dias: [1] }, { inicio: "2026-12-16", termino: { vezes: 3 } });
    expect(proximaDataFixa(rec, "2026-12-01")).toBe("2026-12-21");
    expect(proximaDataFixa(rec, "2027-01-04")).toBe("2027-01-04");
    expect(proximaDataFixa(rec, "2027-01-05")).toBeNull();
  });
});
