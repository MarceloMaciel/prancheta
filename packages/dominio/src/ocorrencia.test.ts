import { describe, expect, it } from "vitest";
import { ErroDominio } from "./erros";
import { AREA_PESSOAL_ID, ESPACO_PADRAO_ID } from "./esquema";
import {
  type AjusteOcorrencias,
  concluiPorOcorrencia,
  conclusaoAvulsa,
  conclusaoDataFixa,
  conclusaoNoDetalhe,
  desfazerConclusaoAvulsa,
  desfazerOcorrencia,
  diasFeitos,
  garantirOcorrenciaAtual,
  idDaOcorrencia,
  idDaOcorrenciaUnica,
  modoDeConclusao,
  notaDaConclusao,
  novaConclusao,
  type Ocorrencia,
  ocorrenciaDaLinha,
  REFERENCIA_UNICA,
  recorrenciaDaTarefa,
  TAMANHO_MAXIMO_NOTA,
  ultimaConclusao,
  ultimaVez,
} from "./ocorrencia";
import { periodoDe, progressoFrequencia, proximaAposConclusao, somarIntervalo } from "./recorrencia";
import { conclusao, type Tarefa } from "./tarefa";

const AGORA = 1_765_584_000_000;
const ESCOVA = { tipo: "apos_conclusao", intervalo: 3, unidade: "mes" } as const;
const LOUCA = { tipo: "frequencia", meta: 5, periodo: "semana" } as const;
const CONTA = { tipo: "data_fixa", inicio: "2026-01-01", regra: { freq: "mensal", dia: 10 } } as const;
const LOUCA_DIARIA = { tipo: "data_fixa", inicio: "2026-01-01", regra: { freq: "diaria" } } as const;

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
  adiadaAte: null,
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
  nota: null,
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
    const desfeita = {
      ...nova,
      ...{ apagadoEm: desfazerOcorrencia(tarefa(), nova, AGORA)?.apagado_em as number },
    };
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
    expect(desfazerOcorrencia(tarefa(), ocorrencia("2026-12-17"), AGORA)).toEqual({ apagado_em: AGORA });
    expect(
      desfazerOcorrencia(tarefa(), ocorrencia("2026-12-17", { apagadoEm: AGORA }), AGORA + 1),
    ).toBeNull();
  });
});

describe("conclusão da tarefa após conclusão", () => {
  it("modo de conclusão por tipo de recorrência", () => {
    expect(modoDeConclusao(tarefa())).toBe("nova_ocorrencia");
    expect(modoDeConclusao(tarefa({ recorrencia: LOUCA }))).toBe("nova_ocorrencia");
    expect(modoDeConclusao(tarefa({ recorrencia: CONTA }))).toBe("ocorrencia_da_data");
    expect(modoDeConclusao(tarefa({ recorrencia: null }))).toBe("tarefa");
    expect(concluiPorOcorrencia(tarefa({ recorrencia: CONTA }))).toBe(true);
    expect(concluiPorOcorrencia(tarefa({ recorrencia: null }))).toBe(false);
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
        nota: "voltar em 4 meses",
      }),
    ).toEqual({
      id: "x",
      tarefaId: "t",
      referencia: "2026-12-17",
      concluidaEm: AGORA,
      arquivadaEm: null,
      apagadoEm: null,
      nota: "voltar em 4 meses",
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

describe("garantirOcorrenciaAtual (T2.8)", () => {
  /** Aplica o ajuste numa lista em memória, como o banco faria. */
  function aplicar(lista: Ocorrencia[], ajuste: AjusteOcorrencias): Ocorrencia[] {
    const nova = lista.map((o) => {
      const a = ajuste.alterar.find((x) => x.id === o.id);
      return a ? { ...o, arquivadaEm: (a.campos.arquivada_em as number) ?? o.arquivadaEm } : o;
    });
    if (ajuste.criar) {
      nova.push({
        id: ajuste.criar.id,
        tarefaId: ajuste.criar.campos.tarefa_id as string,
        referencia: ajuste.criar.campos.referencia as string,
        concluidaEm: null,
        arquivadaEm: null,
        apagadoEm: null,
        nota: null,
      });
    }
    return nova;
  }

  const pendentes = (lista: Ocorrencia[]) =>
    lista.filter((o) => o.arquivadaEm === null && o.concluidaEm === null);
  const louca = tarefa({ titulo: "Lavar a louça", recorrencia: LOUCA_DIARIA });

  it("3 dias sem abrir mostram uma louça, e não três", () => {
    let lista = aplicar([], garantirOcorrenciaAtual(louca, [], "2026-12-14", AGORA));
    expect(pendentes(lista).map((o) => o.referencia)).toEqual(["2026-12-14"]);
    lista = aplicar(lista, garantirOcorrenciaAtual(louca, lista, "2026-12-17", AGORA));
    expect(pendentes(lista).map((o) => o.referencia)).toEqual(["2026-12-17"]);
    expect(lista.find((o) => o.referencia === "2026-12-14")?.arquivadaEm).toBe(AGORA);
    expect(lista).toHaveLength(2); // os dias 15 e 16 nunca foram criados
  });

  it("rodar duas vezes seguidas não muda nada na segunda", () => {
    const lista = aplicar([], garantirOcorrenciaAtual(louca, [], "2026-12-17", AGORA));
    expect(garantirOcorrenciaAtual(louca, lista, "2026-12-17", AGORA + 1)).toEqual({
      criar: null,
      alterar: [],
    });
  });

  it("ID determinístico: dois aparelhos criam a mesma ocorrência", () => {
    const a = garantirOcorrenciaAtual(louca, [], "2026-12-17", AGORA);
    const b = garantirOcorrenciaAtual(louca, [], "2026-12-17", AGORA + 999);
    expect(a.criar?.id).toBe(b.criar?.id);
    expect(a.criar?.id).toBe(idDaOcorrencia(louca.id, "2026-12-17"));
    expect(a.criar?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("conta de luz: a do dia 10 continua até a próxima chegar", () => {
    const conta = tarefa({ titulo: "Conta de luz", recorrencia: CONTA });
    let lista = aplicar([], garantirOcorrenciaAtual(conta, [], "2026-12-12", AGORA));
    expect(pendentes(lista).map((o) => o.referencia)).toEqual(["2026-12-10"]);
    expect(garantirOcorrenciaAtual(conta, lista, "2027-01-09", AGORA)).toEqual({ criar: null, alterar: [] });
    lista = aplicar(lista, garantirOcorrenciaAtual(conta, lista, "2027-01-10", AGORA));
    expect(pendentes(lista).map((o) => o.referencia)).toEqual(["2027-01-10"]);
  });

  it("não arquiva as concluídas e nem cria antes da primeira data", () => {
    const conta = tarefa({ recorrencia: { ...CONTA, inicio: "2026-12-11" } });
    expect(garantirOcorrenciaAtual(conta, [], "2026-12-20", AGORA)).toEqual({ criar: null, alterar: [] });
    const feita = ocorrencia("2026-12-14", { id: idDaOcorrencia(louca.id, "2026-12-14") });
    expect(garantirOcorrenciaAtual(louca, [feita], "2026-12-17", AGORA).alterar).toEqual([]);
  });

  it("virar a semana com 2/5 na frequência não cria nem arquiva nada (a conta zera na leitura)", () => {
    const freq = tarefa({ recorrencia: LOUCA });
    const duas = [ocorrencia("2026-12-15"), ocorrencia("2026-12-16")];
    expect(progressoFrequencia(LOUCA, diasFeitos(duas), "2026-12-20")).toEqual({ feitas: 2, meta: 5 });
    expect(garantirOcorrenciaAtual(freq, duas, "2026-12-21", AGORA)).toEqual({ criar: null, alterar: [] });
    expect(progressoFrequencia(LOUCA, diasFeitos(duas), "2026-12-21")).toEqual({ feitas: 0, meta: 5 });
  });

  it("tarefa apagada: nada a fazer", () => {
    expect(
      garantirOcorrenciaAtual(
        tarefa({ recorrencia: LOUCA_DIARIA, apagadoEm: AGORA }),
        [],
        "2026-12-17",
        AGORA,
      ),
    ).toEqual({
      criar: null,
      alterar: [],
    });
  });
});

describe("conclusaoDataFixa", () => {
  const conta = tarefa({ titulo: "Conta de luz", recorrencia: CONTA });
  const id10 = idDaOcorrencia(conta.id, "2026-12-10");
  const pendente10 = ocorrencia("2026-12-10", { id: id10, concluidaEm: null });

  it("conclui a ocorrência atual, já criada", () => {
    expect(conclusaoDataFixa(conta, [pendente10], "2026-12-12", AGORA)).toEqual({
      criar: false,
      escrita: { id: id10, campos: { concluida_em: AGORA } },
    });
  });

  it("cria a atual já concluída se ainda não existe", () => {
    expect(conclusaoDataFixa(conta, [], "2026-12-12", AGORA)).toEqual({
      criar: true,
      escrita: { id: id10, campos: { tarefa_id: conta.id, referencia: "2026-12-10", concluida_em: AGORA } },
    });
  });

  it("com a atual feita, adianta a próxima; com as duas feitas, nada", () => {
    const feita10 = { ...pendente10, concluidaEm: AGORA };
    const adiantada = conclusaoDataFixa(conta, [feita10], "2026-12-12", AGORA);
    expect(adiantada?.escrita.campos).toMatchObject({ referencia: "2027-01-10" });
    const feita01 = ocorrencia("2027-01-10", { id: idDaOcorrencia(conta.id, "2027-01-10") });
    expect(conclusaoDataFixa(conta, [feita10, feita01], "2026-12-12", AGORA)).toBeNull();
    // Em 10/jan, a ocorrência adiantada já existe concluída: garantir não cria outra.
    expect(garantirOcorrenciaAtual(conta, [feita10, feita01], "2027-01-10", AGORA)).toEqual({
      criar: null,
      alterar: [],
    });
  });

  it("antes da primeira data, conclui a primeira", () => {
    const futura = tarefa({ recorrencia: { ...CONTA, inicio: "2026-12-11" } });
    expect(conclusaoDataFixa(futura, [], "2026-12-20", AGORA)?.escrita.campos).toMatchObject({
      referencia: "2027-01-10",
    });
  });

  it("desfazer limpa a conclusão e a mesma linha volta a valer", () => {
    const feita10 = { ...pendente10, concluidaEm: AGORA };
    expect(desfazerOcorrencia(conta, feita10, AGORA)).toEqual({ concluida_em: null });
    expect(desfazerOcorrencia(conta, pendente10, AGORA)).toBeNull();
    expect(conclusaoDataFixa(conta, [pendente10], "2026-12-12", AGORA)?.escrita.id).toBe(id10);
  });

  it("concluir de novo uma linha arquivada desarquiva", () => {
    const arquivada = { ...pendente10, arquivadaEm: AGORA - 1 };
    expect(conclusaoDataFixa(conta, [arquivada], "2026-12-12", AGORA)?.escrita.campos).toEqual({
      concluida_em: AGORA,
      arquivada_em: null,
    });
  });

  it("a tarefa de data fixa em si nunca fica concluída", () => {
    expect(() => conclusao(conta, AGORA)).toThrow(TypeError);
    expect(() => novaConclusao(conta, { feitaEm: "2026-12-12", hoje: "2026-12-12", agora: AGORA })).toThrow(
      TypeError,
    );
  });
});

describe("conclusão da tarefa avulsa (T2.13)", () => {
  const avulsa = tarefa({ titulo: "Marcar o dentista", recorrencia: null });
  const idUnica = idDaOcorrenciaUnica(avulsa.id);

  /** A ocorrência como ficaria no banco depois da escrita. */
  function gravada(
    antes: Ocorrencia | undefined,
    r: ReturnType<typeof conclusaoAvulsa>,
  ): Ocorrencia | undefined {
    if (!r.ocorrencia) return antes;
    const c = r.ocorrencia.escrita.campos;
    const base: Ocorrencia = antes ?? {
      ...ocorrencia(REFERENCIA_UNICA, { id: r.ocorrencia.escrita.id }),
      concluidaEm: null,
    };
    return {
      ...base,
      ...("concluida_em" in c ? { concluidaEm: c.concluida_em as number | null } : {}),
      ...("apagado_em" in c ? { apagadoEm: c.apagado_em as number | null } : {}),
      ...("arquivada_em" in c ? { arquivadaEm: c.arquivada_em as number | null } : {}),
    };
  }

  it("a primeira conclusão marca a tarefa e cria a ocorrência única, com ID determinístico", () => {
    const r = conclusaoAvulsa(avulsa, undefined, AGORA);
    expect(r.tarefa).toEqual({ concluida_em: AGORA });
    expect(r.ocorrencia).toEqual({
      criar: true,
      escrita: { id: idUnica, campos: { tarefa_id: avulsa.id, referencia: "unica", concluida_em: AGORA } },
    });
    expect(idUnica).toBe(idDaOcorrencia(avulsa.id, "unica"));
  });

  it("já concluída: nada muda", () => {
    const feita = ocorrencia(REFERENCIA_UNICA, { id: idUnica });
    expect(conclusaoAvulsa({ ...avulsa, concluidaEm: AGORA }, feita, AGORA + 1)).toEqual({
      tarefa: null,
      ocorrencia: null,
    });
  });

  it("desfazer não apaga a nota; concluir de novo reaproveita a mesma linha, com a nota", () => {
    const comNota = ocorrencia(REFERENCIA_UNICA, { id: idUnica, nota: "voltar em 4 meses" });
    const concluida = { ...avulsa, concluidaEm: AGORA };
    const desfeita = desfazerConclusaoAvulsa(concluida, comNota);
    expect(desfeita).toEqual({
      tarefa: { concluida_em: null },
      ocorrencia: { criar: false, escrita: { id: idUnica, campos: { concluida_em: null } } },
    });
    const depoisDeDesfazer = { ...comNota, concluidaEm: null };
    const r = conclusaoAvulsa(avulsa, depoisDeDesfazer, AGORA + 10);
    expect(r.ocorrencia).toEqual({
      criar: false,
      escrita: { id: idUnica, campos: { concluida_em: AGORA + 10 } },
    });
    expect(gravada(depoisDeDesfazer, r)?.nota).toBe("voltar em 4 meses");
  });

  it("tarefa concluída antes da T2.13 (sem ocorrência): desfazer só limpa a tarefa", () => {
    expect(desfazerConclusaoAvulsa({ ...avulsa, concluidaEm: AGORA }, undefined)).toEqual({
      tarefa: { concluida_em: null },
      ocorrencia: null,
    });
  });

  it("reabrir limpa a marca mesmo se a tarefa concluída ganhou repetição depois", () => {
    const marcadaQueRepete = { ...avulsa, recorrencia: ESCOVA, concluidaEm: AGORA };
    const unica = ocorrencia(REFERENCIA_UNICA, { id: idUnica, nota: "voltar em 4 meses" });
    expect(desfazerConclusaoAvulsa(marcadaQueRepete, unica)).toEqual({
      tarefa: { concluida_em: null },
      ocorrencia: { criar: false, escrita: { id: idUnica, campos: { concluida_em: null } } },
    });
  });

  it("recorrente não se conclui como avulsa; apagada é recusada", () => {
    expect(() => conclusaoAvulsa(tarefa(), undefined, AGORA)).toThrow(TypeError);
    expect(() => conclusaoAvulsa({ ...avulsa, apagadoEm: AGORA }, undefined, AGORA)).toThrow(ErroDominio);
  });

  it("desfazer decide pelo ID: a única volta a valer mesmo se a tarefa virou recorrente", () => {
    const unica = ocorrencia(REFERENCIA_UNICA, { id: idUnica });
    expect(desfazerOcorrencia(tarefa(), unica, AGORA)).toEqual({ concluida_em: null });
  });
});

describe("notaDaConclusao (T2.13)", () => {
  const feita = ocorrencia("2026-12-17");

  it("grava sem espaços nas pontas; vazio limpa; igual não muda nada", () => {
    expect(notaDaConclusao(feita, "  voltar em 4 meses \n")).toEqual({ nota: "voltar em 4 meses" });
    expect(notaDaConclusao({ ...feita, nota: "x" }, "   ")).toEqual({ nota: null });
    expect(notaDaConclusao({ ...feita, nota: "x" }, "x")).toBeNull();
    expect(notaDaConclusao(feita, "")).toBeNull();
  });

  it("nota longa demais e conclusão desfeita são recusadas", () => {
    expect(() => notaDaConclusao(feita, "a".repeat(TAMANHO_MAXIMO_NOTA + 1))).toThrow(ErroDominio);
    expect(notaDaConclusao(feita, "a".repeat(TAMANHO_MAXIMO_NOTA))).not.toBeNull();
    expect(() => notaDaConclusao({ ...feita, apagadoEm: AGORA }, "oi")).toThrow(ErroDominio);
  });
});

describe("ultimaConclusao (T2.13)", () => {
  it("a do dia mais recente em que foi feita; empate fica com a registrada por último", () => {
    const marco = ocorrencia("2026-03-02");
    const dez = ocorrencia("2026-12-01", { concluidaEm: AGORA });
    const dezDepois = ocorrencia("2026-12-01", { concluidaEm: AGORA + 5 });
    expect(ultimaConclusao([marco, dezDepois, dez])).toBe(dezDepois);
  });

  it("ignora desfeitas, pendentes e períodos; acha a única da avulsa", () => {
    const desfeita = ocorrencia("2026-12-10", { apagadoEm: AGORA });
    const pendente = ocorrencia("2026-12-11", { concluidaEm: null });
    expect(ultimaConclusao([desfeita, pendente, ocorrencia("2026-W50")])).toBeNull();
    const unica = ocorrencia(REFERENCIA_UNICA);
    expect(ultimaConclusao([unica])).toBe(unica);
  });
});

describe("conclusaoNoDetalhe (T2.13)", () => {
  const antiga = ocorrencia("2026-12-01", { id: "antiga", nota: "A" });
  const recente = ocorrencia("2026-12-20", { id: "recente" });

  it("avulsa que já foi recorrente: mostra a única, não a conclusão antiga com data", () => {
    const avulsa = tarefa({ recorrencia: null, concluidaEm: AGORA });
    const unica = ocorrencia(REFERENCIA_UNICA, { id: idDaOcorrenciaUnica(avulsa.id), nota: "B" });
    expect(conclusaoNoDetalhe(avulsa, [antiga, unica], null)).toBe(unica);
    expect(conclusaoNoDetalhe(avulsa, [antiga], null)).toBeNull();
  });

  it("a conclusão pedida vale mais que a mais recente (fiz em outro dia)", () => {
    expect(conclusaoNoDetalhe(tarefa(), [antiga, recente], "antiga")).toBe(antiga);
    expect(conclusaoNoDetalhe(tarefa(), [antiga, recente], null)).toBe(recente);
  });

  it("se a pedida foi desfeita, volta para a última", () => {
    const desfeita = { ...antiga, apagadoEm: AGORA };
    expect(conclusaoNoDetalhe(tarefa(), [desfeita, recente], "antiga")).toBe(recente);
  });
});
