import { AREA_PESSOAL_ID, ESPACO_PADRAO_ID, type Ocorrencia, type Tarefa } from "@prancheta/dominio";
import { describe, expect, it } from "vitest";
import { rotuloDaNota, textoDaSituacao, textoDepoisDeConcluir } from "./textos";

// 2026-12-17 é uma quinta-feira.
const HOJE = "2026-12-17";

const tarefa = (recorrencia: unknown): Tarefa => ({
  id: "0193a1b2-0000-7000-8000-0000000000aa",
  espacoId: ESPACO_PADRAO_ID,
  areaId: AREA_PESSOAL_ID,
  titulo: "Tarefa",
  notas: null,
  quando: "hoje",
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

const feita = (referencia: string): Ocorrencia => ({
  id: `0193a1b2-0000-7000-8000-${referencia.replaceAll("-", "").padStart(12, "0")}`,
  tarefaId: "0193a1b2-0000-7000-8000-0000000000aa",
  referencia,
  concluidaEm: 1,
  arquivadaEm: null,
  apagadoEm: null,
  nota: null,
});

describe("textoDepoisDeConcluir", () => {
  it("avulsa: nada a acrescentar", () => {
    expect(textoDepoisDeConcluir(tarefa(null), [], HOJE, HOJE)).toBe("");
  });

  it("após conclusão: a próxima conta do dia informado", () => {
    const escova = tarefa({ tipo: "apos_conclusao", intervalo: 1, unidade: "semana" });
    expect(textoDepoisDeConcluir(escova, [], HOJE, HOJE)).toBe("Próxima: 24 de dez");
    expect(textoDepoisDeConcluir(escova, [], "2026-12-16", HOJE)).toBe("Próxima: quarta");
  });

  it("frequência: o progresso já com esta conclusão", () => {
    const louca = tarefa({ tipo: "frequencia", meta: 5, periodo: "semana" });
    expect(textoDepoisDeConcluir(louca, [feita("2026-12-14"), feita("2026-12-15")], HOJE, HOJE)).toBe(
      "3/5 nesta semana",
    );
  });

  it("data fixa: a próxima, se a atual estava por fazer", () => {
    const conta = tarefa({ tipo: "data_fixa", inicio: "2026-01-01", regra: { freq: "mensal", dia: 10 } });
    expect(textoDepoisDeConcluir(conta, [], HOJE, HOJE)).toBe("Próxima: 10 de jan de 2027");
  });

  it("data fixa antes da primeira data: concluir adianta a primeira, sem anunciá-la como próxima", () => {
    const futura = tarefa({ tipo: "data_fixa", inicio: "2027-02-01", regra: { freq: "mensal", dia: 5 } });
    expect(textoDepoisDeConcluir(futura, [], HOJE, HOJE)).toBe("");
  });
});

describe("textoDaSituacao", () => {
  it("após conclusão sem nenhuma vez e com uma", () => {
    expect(textoDaSituacao({ tipo: "apos_conclusao", ultimaVez: null, proxima: null }, HOJE)).toBe(
      "Ainda não foi feita",
    );
    expect(
      textoDaSituacao({ tipo: "apos_conclusao", ultimaVez: "2026-12-16", proxima: "2027-03-16" }, HOJE),
    ).toBe("Última vez: ontem · próxima: 16 de mar de 2027");
  });

  it("data fixa por fazer e feita", () => {
    const base = { tipo: "data_fixa", atual: "2026-12-10", proxima: "2027-01-10" } as const;
    expect(textoDaSituacao({ ...base, atualFeita: false }, HOJE)).toBe("A de 10 de dez está por fazer");
    expect(textoDaSituacao({ ...base, atualFeita: true }, HOJE)).toBe("Feita · próxima: 10 de jan de 2027");
  });
});

describe("rotuloDaNota", () => {
  it("diz de qual conclusão é a nota", () => {
    const t = tarefa({ tipo: "apos_conclusao", intervalo: 3, unidade: "mes" });
    const antes = feita("2026-12-05");
    const ultima = feita("2026-12-15");
    expect(rotuloDaNota(t, ultima, [antes, ultima], HOJE)).toBe("Nota da última vez");
    expect(rotuloDaNota(t, antes, [antes, ultima], HOJE)).toBe("Nota de 5 de dez");
    expect(rotuloDaNota({ ...t, concluidaEm: 1 }, antes, [antes], HOJE)).toBe("Nota da conclusão");
  });
});
