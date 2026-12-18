import { describe, expect, it } from "vitest";
import { adiamento, estaAdiada, partesDaQuebra, podeAdiar, sugerirAoAdiar, voltaEm } from "./adiamento";
import { ErroDominio } from "./erros";
import { AREA_PESSOAL_ID, ESPACO_PADRAO_ID } from "./esquema";
import type { Tarefa } from "./tarefa";

// 2026-12-17 é uma quinta-feira.
const HOJE = "2026-12-17";

const tarefa = (mudar: Partial<Tarefa> = {}): Tarefa => ({
  id: "0193a1b2-0000-7000-8000-0000000000aa",
  espacoId: ESPACO_PADRAO_ID,
  areaId: AREA_PESSOAL_ID,
  titulo: "Arrumar o armário",
  notas: null,
  quando: "hoje",
  prazo: null,
  horarioAgendado: null,
  recorrencia: null,
  lembretes: [],
  tags: [],
  concluidaEm: null,
  adiamentos: 0,
  adiadaAte: null,
  ordem: "a0",
  apagadoEm: null,
  ...mudar,
});

describe("voltaEm", () => {
  it("Hoje volta amanhã; Esta semana volta na próxima segunda", () => {
    expect(voltaEm("hoje", HOJE)).toBe("2026-12-18");
    expect(voltaEm("semana", HOJE)).toBe("2026-12-21");
    expect(voltaEm("hoje", "2026-12-31")).toBe("2027-01-01");
  });

  it("adiar a semana numa segunda ou num domingo vai para a segunda seguinte", () => {
    expect(voltaEm("semana", "2026-12-21")).toBe("2026-12-28");
    expect(voltaEm("semana", "2026-12-27")).toBe("2026-12-28");
  });
});

describe("adiamento", () => {
  it("guarda a data em que volta e soma um, sem mudar o quando", () => {
    expect(adiamento(tarefa(), HOJE)).toEqual({ adiada_ate: "2026-12-18", adiamentos: 1 });
    expect(adiamento(tarefa({ quando: "semana", adiamentos: 2 }), HOJE)).toEqual({
      adiada_ate: "2026-12-21",
      adiamentos: 3,
    });
  });

  it("só adia o que está em Hoje ou Esta semana", () => {
    expect(podeAdiar(tarefa({ quando: "algum_dia" }))).toBe(false);
    expect(podeAdiar(tarefa({ quando: null }))).toBe(false);
    expect(podeAdiar(tarefa({ concluidaEm: 1 }))).toBe(false);
    expect(() => adiamento(tarefa({ quando: "algum_dia" }), HOJE)).toThrow(ErroDominio);
    expect(() => adiamento(tarefa({ apagadoEm: 1 }), HOJE)).toThrow(ErroDominio);
  });

  it("adiada fica escondida até a data em que volta, e só", () => {
    const adiada = tarefa({ adiadaAte: "2026-12-18" });
    expect(estaAdiada(adiada, HOJE)).toBe(true);
    expect(estaAdiada(adiada, "2026-12-18")).toBe(false);
    expect(estaAdiada(tarefa(), HOJE)).toBe(false);
  });
});

describe("sugestão gentil", () => {
  it("aparece a partir do 3º adiamento", () => {
    expect(sugerirAoAdiar(tarefa({ adiamentos: 0 }))).toBe(false);
    expect(sugerirAoAdiar(tarefa({ adiamentos: 1 }))).toBe(false);
    expect(sugerirAoAdiar(tarefa({ adiamentos: 2 }))).toBe(true);
    expect(sugerirAoAdiar(tarefa({ adiamentos: 7 }))).toBe(true);
  });
});

describe("partesDaQuebra", () => {
  it("uma parte por linha, sem linhas em branco", () => {
    expect(partesDaQuebra("  separar roupas \n\n doar o que não serve\r\nguardar o resto  ")).toEqual([
      "separar roupas",
      "doar o que não serve",
      "guardar o resto",
    ]);
  });

  it("recusa quebrar em nada", () => {
    expect(() => partesDaQuebra(" \n  ")).toThrow(ErroDominio);
  });
});
