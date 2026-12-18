import { describe, expect, it } from "vitest";
import { ErroDominio } from "./erros";
import { AREA_PESSOAL_ID, ESPACO_PADRAO_ID } from "./esquema";
import {
  concluiPorOcorrencia,
  desfazerOcorrencia,
  diasFeitos,
  novaConclusao,
  type Ocorrencia,
  ocorrenciaDaLinha,
  recorrenciaDaTarefa,
  ultimaVez,
} from "./ocorrencia";
import { periodoDe, progressoFrequencia, proximaAposConclusao, somarIntervalo } from "./recorrencia";
import { conclusao, type Tarefa } from "./tarefa";

const AGORA = 1_765_584_000_000;
const ESCOVA = { tipo: "apos_conclusao", intervalo: 3, unidade: "mes" } as const;
const LOUCA = { tipo: "frequencia", meta: 5, periodo: "semana" } as const;

const tarefa = (mudar: Partial<Tarefa> = {}): Tarefa => ({
  id: "0193a1b2-0000-7000-8000-0000000000aa",
  espacoId: ESPACO_PADRAO_ID,
  areaId: AREA_PESSOAL_ID,
  titulo: "Trocar a escova de dentes",
  notas: null,
  quando: null,
  prazo: null,
  horarioAgendado: null,
  recorrencia: ESCOVA,
  lembretes: [],
  tags: [],
  concluidaEm: null,
  adiamentos: 0,
  ordem: "a0",
  apagadoEm: null,
  ...mudar,
});

let seq = 0;
const ocorrencia = (referencia: string, mudar: Partial<Ocorrencia> = {}): Ocorrencia => ({
  id: `0193a1b2-0000-7000-8000-0000000001${String(++seq).padStart(2, "0")}`,
  tarefaId: tarefa().id,
  referencia,
  concluidaEm: AGORA,
  arquivadaEm: null,
  apagadoEm: null,
  ...mudar,
});

describe("somarIntervalo", () => {
  it("dias e semanas", () => {
    expect(somarIntervalo("2026-12-17", 10, "dia")).toBe("2026-12-27");
    expect(somarIntervalo("2026-12-17", 2, "semana")).toBe("2026-12-31");
  });

  it("meses mantêm o dia, atravessam o ano e caem no último dia do mês curto", () => {
    expect(somarIntervalo("2026-12-17", 3, "mes")).toBe("2027-03-17");
    expect(somarIntervalo("2026-01-31", 1, "mes")).toBe("2026-02-28");
    expect(somarIntervalo("2027-11-30", 3, "mes")).toBe("2028-02-29");
    expect(somarIntervalo("2026-06-09", 6, "mes")).toBe("2026-12-09");
    expect(somarIntervalo("2026-03-15", 24, "mes")).toBe("2028-03-15");
  });
});

describe("proximaAposConclusao", () => {
  it("última vez + intervalo; sem última vez, null", () => {
    expect(proximaAposConclusao(ESCOVA, "2026-12-17")).toBe("2027-03-17");
    expect(proximaAposConclusao(ESCOVA, null)).toBeNull();
  });
});

describe("ultimaVez", () => {
  it("é o dia mais recente entre as concluídas, ignorando a ordem de gravação", () => {
    expect(ultimaVez([ocorrencia("2026-12-17"), ocorrencia("2026-03-02"), ocorrencia("2026-09-10")])).toBe(
      "2026-12-17",
    );
  });

  it("ignora apagadas (conclusão desfeita) e não concluídas", () => {
    const desfeita = ocorrencia("2026-12-17", { apagadoEm: AGORA });
    expect(
      ultimaVez([ocorrencia("2026-09-10"), desfeita, ocorrencia("2026-12-01", { concluidaEm: null })]),
    ).toBe("2026-09-10");
    expect(ultimaVez([])).toBeNull();
  });

  it("desfazer a conclusão desfaz a próxima", () => {
    const antes = ocorrencia("2026-09-17");
    const nova = ocorrencia("2026-12-17");
    expect(proximaAposConclusao(ESCOVA, ultimaVez([antes, nova]))).toBe("2027-03-17");
    const desfeita = { ...nova, ...{ apagadoEm: desfazerOcorrencia(nova, AGORA)?.apagado_em as number } };
    expect(proximaAposConclusao(ESCOVA, ultimaVez([antes, desfeita]))).toBe("2026-12-17");
  });
});

describe("novaConclusao", () => {
  it("referencia é o dia em que foi feita; concluida_em é quando foi registrada", () => {
    expect(novaConclusao(tarefa(), { feitaEm: "2026-12-16", hoje: "2026-12-17", agora: AGORA })).toEqual({
      tarefa_id: tarefa().id,
      referencia: "2026-12-16",
      concluida_em: AGORA,
    });
  });

  it("aceita uma data bem antiga ('fui em março') e recusa o futuro", () => {
    expect(
      novaConclusao(tarefa(), { feitaEm: "2026-03-10", hoje: "2026-12-17", agora: AGORA }),
    ).toMatchObject({
      referencia: "2026-03-10",
    });
    expect(() =>
      novaConclusao(tarefa(), { feitaEm: "2026-12-18", hoje: "2026-12-17", agora: AGORA }),
    ).toThrow(ErroDominio);
  });

  it("recusa tarefa apagada, tarefa sem após conclusão e data inválida", () => {
    const dados = { feitaEm: "2026-12-17", hoje: "2026-12-17", agora: AGORA };
    expect(() => novaConclusao(tarefa({ apagadoEm: AGORA }), dados)).toThrow(ErroDominio);
    expect(() => novaConclusao(tarefa({ recorrencia: null }), dados)).toThrow(TypeError);
    expect(() => novaConclusao(tarefa(), { ...dados, feitaEm: "2026-02-30" })).toThrow(TypeError);
  });
});

describe("desfazerOcorrencia", () => {
  it("apaga logicamente; de novo não muda nada", () => {
    expect(desfazerOcorrencia(ocorrencia("2026-12-17"), AGORA)).toEqual({ apagado_em: AGORA });
    expect(desfazerOcorrencia(ocorrencia("2026-12-17", { apagadoEm: AGORA }), AGORA + 1)).toBeNull();
  });
});

describe("conclusão da tarefa após conclusão", () => {
  it("apos_conclusao e frequencia se concluem por ocorrência; avulsa e data fixa, não (ainda)", () => {
    expect(concluiPorOcorrencia(tarefa())).toBe(true);
    expect(concluiPorOcorrencia(tarefa({ recorrencia: LOUCA }))).toBe(true);
    expect(concluiPorOcorrencia(tarefa({ recorrencia: null }))).toBe(false);
    expect(
      concluiPorOcorrencia(
        tarefa({ recorrencia: { tipo: "data_fixa", inicio: "2026-01-01", regra: { freq: "diaria" } } }),
      ),
    ).toBe(false);
  });

  it("frequência: a tarefa não fica concluída e a conclusão vira ocorrência do dia", () => {
    const louca = tarefa({ recorrencia: LOUCA });
    expect(() => conclusao(louca, AGORA)).toThrow(TypeError);
    expect(novaConclusao(louca, { feitaEm: "2026-12-17", hoje: "2026-12-17", agora: AGORA })).toMatchObject({
      referencia: "2026-12-17",
    });
  });

  it("a tarefa em si nunca fica concluída", () => {
    expect(() => conclusao(tarefa(), AGORA)).toThrow(TypeError);
  });

  it("recorrência inválida gravada vira 'sem recorrência' na leitura", () => {
    expect(recorrenciaDaTarefa(tarefa({ recorrencia: { tipo: "apos_conclusao", intervalo: 0 } }))).toBeNull();
  });
});

describe("ocorrenciaDaLinha", () => {
  it("converte as colunas", () => {
    expect(
      ocorrenciaDaLinha({
        id: "x",
        tarefa_id: "t",
        referencia: "2026-12-17",
        concluida_em: AGORA,
        arquivada_em: null,
        apagado_em: null,
      }),
    ).toEqual({
      id: "x",
      tarefaId: "t",
      referencia: "2026-12-17",
      concluidaEm: AGORA,
      arquivadaEm: null,
      apagadoEm: null,
    });
  });
});

describe("periodoDe", () => {
  it("semana de segunda a domingo, atravessando mês e ano", () => {
    expect(periodoDe("2026-12-17", "semana")).toEqual({ inicio: "2026-12-14", fim: "2026-12-20" });
    expect(periodoDe("2026-12-14", "semana")).toEqual({ inicio: "2026-12-14", fim: "2026-12-20" });
    expect(periodoDe("2026-12-20", "semana")).toEqual({ inicio: "2026-12-14", fim: "2026-12-20" });
    expect(periodoDe("2027-01-01", "semana")).toEqual({ inicio: "2026-12-28", fim: "2027-01-03" });
  });

  it("mês do dia 1 ao último", () => {
    expect(periodoDe("2028-02-10", "mes")).toEqual({ inicio: "2028-02-01", fim: "2028-02-29" });
  });
});

describe("progressoFrequencia", () => {
  const feitas = [
    ocorrencia("2026-12-11"), // sexta da semana anterior
    ocorrencia("2026-12-14"),
    ocorrencia("2026-12-15"),
    ocorrencia("2026-12-15"), // duas no mesmo dia contam duas
    ocorrencia("2026-12-16", { apagadoEm: AGORA }), // desfeita
  ];

  it("conta as conclusões da semana atual: 3/5", () => {
    expect(progressoFrequencia(LOUCA, diasFeitos(feitas), "2026-12-17")).toEqual({ feitas: 3, meta: 5 });
  });

  it("virar a semana zera a conta, sem acumular o que faltou", () => {
    expect(progressoFrequencia(LOUCA, diasFeitos(feitas), "2026-12-21")).toEqual({ feitas: 0, meta: 5 });
  });

  it("conclusão com data passada conta no período daquele dia", () => {
    const ontemDaSemanaPassada = [...feitas, ocorrencia("2026-12-13")];
    expect(progressoFrequencia(LOUCA, diasFeitos(ontemDaSemanaPassada), "2026-12-17").feitas).toBe(3);
    expect(progressoFrequencia(LOUCA, diasFeitos(ontemDaSemanaPassada), "2026-12-13").feitas).toBe(2);
  });

  it("passar da meta conta normalmente", () => {
    const sete = Array.from({ length: 7 }, (_, i) => `2026-12-${14 + i}`);
    expect(progressoFrequencia(LOUCA, sete, "2026-12-20")).toEqual({ feitas: 7, meta: 5 });
  });

  it("por mês", () => {
    const mensal = { tipo: "frequencia", meta: 2, periodo: "mes" } as const;
    expect(progressoFrequencia(mensal, ["2026-11-30", "2026-12-01", "2026-12-31"], "2026-12-17")).toEqual({
      feitas: 2,
      meta: 2,
    });
  });
});
