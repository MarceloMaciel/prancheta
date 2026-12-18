import { describe, expect, it } from "vitest";
import { AREA_PESSOAL_ID, ESPACO_PADRAO_ID } from "./esquema";
import { idDaOcorrencia, type Ocorrencia } from "./ocorrencia";
import type { Recorrencia } from "./recorrencia";
import { descreverRecorrencia, situacaoDaRecorrencia } from "./situacao";
import type { Tarefa } from "./tarefa";

// 2026-12-17 é uma quinta-feira.
const HOJE = "2026-12-17";
const ID = "0193a1b2-0000-7000-8000-0000000000aa";

const tarefa = (recorrencia: unknown): Tarefa => ({
  id: ID,
  espacoId: ESPACO_PADRAO_ID,
  areaId: AREA_PESSOAL_ID,
  titulo: "Tarefa",
  notas: null,
  quando: null,
  prazo: null,
  horarioAgendado: null,
  recorrencia,
  lembretes: [],
  tags: [],
  concluidaEm: null,
  adiamentos: 0,
  adiadaAte: null,
  ordem: "a0",
  apagadoEm: null,
});

let seq = 0;
const feita = (referencia: string, mudar: Partial<Ocorrencia> = {}): Ocorrencia => ({
  id: `0193a1b2-0000-7000-8000-0000000002${String(++seq).padStart(2, "0")}`,
  tarefaId: ID,
  referencia,
  concluidaEm: 1,
  arquivadaEm: null,
  apagadoEm: null,
  nota: null,
  ...mudar,
});

describe("descreverRecorrencia", () => {
  const casos: [Recorrencia, string][] = [
    [{ tipo: "data_fixa", inicio: HOJE, regra: { freq: "diaria" } }, "Todo dia"],
    [
      { tipo: "data_fixa", inicio: HOJE, regra: { freq: "semanal", dias: [1, 3, 5] } },
      "Toda semana: seg, qua e sex",
    ],
    [{ tipo: "data_fixa", inicio: HOJE, regra: { freq: "semanal", dias: [6] } }, "Toda semana: sáb"],
    [{ tipo: "data_fixa", inicio: HOJE, regra: { freq: "mensal", dia: 10 } }, "Todo mês, dia 10"],
    [
      { tipo: "data_fixa", inicio: HOJE, regra: { freq: "mensal", dia: "ultimo" } },
      "Todo mês, no último dia",
    ],
    [{ tipo: "data_fixa", inicio: HOJE, regra: { freq: "anual", mes: 3, dia: 8 } }, "Todo ano, 8 de março"],
    [
      { tipo: "data_fixa", inicio: HOJE, regra: { freq: "diaria" }, termino: { vezes: 7 } },
      "Todo dia, 7 vezes",
    ],
    [
      { tipo: "data_fixa", inicio: HOJE, regra: { freq: "diaria" }, termino: { ate: "2027-01-10" } },
      "Todo dia, até 10 de janeiro de 2027",
    ],
    [{ tipo: "apos_conclusao", intervalo: 3, unidade: "mes" }, "3 meses depois de concluir"],
    [{ tipo: "apos_conclusao", intervalo: 1, unidade: "semana" }, "1 semana depois de concluir"],
    [{ tipo: "frequencia", meta: 5, periodo: "semana" }, "5x por semana"],
    [{ tipo: "frequencia", meta: 2, periodo: "mes" }, "2x por mês"],
  ];
  it.each(casos)("%j", (rec, texto) => expect(descreverRecorrencia(rec)).toBe(texto));
});

describe("situacaoDaRecorrencia", () => {
  it("não repete: nulo", () => {
    expect(situacaoDaRecorrencia(tarefa(null), [], HOJE)).toBeNull();
    expect(situacaoDaRecorrencia(tarefa({ tipo: "outro" }), [], HOJE)).toBeNull();
  });

  it("data fixa: atual, se já foi feita, e a próxima", () => {
    const conta = tarefa({ tipo: "data_fixa", inicio: "2026-01-01", regra: { freq: "mensal", dia: 10 } });
    expect(situacaoDaRecorrencia(conta, [], HOJE)).toEqual({
      tipo: "data_fixa",
      atual: "2026-12-10",
      atualFeita: false,
      proxima: "2027-01-10",
    });
    const paga = feita("2026-12-10", { id: idDaOcorrencia(ID, "2026-12-10") });
    expect(situacaoDaRecorrencia(conta, [paga], HOJE)).toMatchObject({ atualFeita: true });
    expect(situacaoDaRecorrencia(conta, [{ ...paga, apagadoEm: 1 }], HOJE)).toMatchObject({
      atualFeita: false,
    });
  });

  it("data fixa antes do início: sem atual, a próxima é a primeira", () => {
    const futura = tarefa({ tipo: "data_fixa", inicio: "2027-02-01", regra: { freq: "mensal", dia: 5 } });
    expect(situacaoDaRecorrencia(futura, [], HOJE)).toEqual({
      tipo: "data_fixa",
      atual: null,
      atualFeita: false,
      proxima: "2027-02-05",
    });
  });

  it("após conclusão: última vez e próxima; sem conclusão, sem próxima", () => {
    const escova = tarefa({ tipo: "apos_conclusao", intervalo: 3, unidade: "mes" });
    expect(situacaoDaRecorrencia(escova, [], HOJE)).toEqual({
      tipo: "apos_conclusao",
      ultimaVez: null,
      proxima: null,
    });
    expect(situacaoDaRecorrencia(escova, [feita("2026-09-01"), feita("2026-12-01")], HOJE)).toEqual({
      tipo: "apos_conclusao",
      ultimaVez: "2026-12-01",
      proxima: "2027-03-01",
    });
  });

  it("frequência: progresso da semana de hoje", () => {
    const louca = tarefa({ tipo: "frequencia", meta: 5, periodo: "semana" });
    const ocorrencias = [feita("2026-12-13"), feita("2026-12-14"), feita("2026-12-16"), feita("2026-12-17")];
    expect(situacaoDaRecorrencia(louca, ocorrencias, HOJE)).toEqual({
      tipo: "frequencia",
      progresso: { feitas: 3, meta: 5 },
      periodo: "semana",
    });
  });
});
