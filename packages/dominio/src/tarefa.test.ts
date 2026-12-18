import { describe, expect, it } from "vitest";
import { ErroDominio } from "./erros";
import { AREA_PESSOAL_ID, AREA_TRABALHO_ID, ESPACO_PADRAO_ID } from "./esquema";
import { chaveEntre } from "./ordem";
import {
  apagamento,
  conclusao,
  desfazerConclusao,
  edicao,
  type LinhaTarefa,
  novaTarefa,
  type Tarefa,
  tarefaDaLinha,
} from "./tarefa";

const AGORA = 1_765_584_000_000;

const linha: LinhaTarefa = {
  id: "0193a1b2-0000-7000-8000-0000000000aa",
  espaco_id: ESPACO_PADRAO_ID,
  area_id: AREA_PESSOAL_ID,
  titulo: "Lavar a louça",
  notas: null,
  quando: "hoje",
  prazo: null,
  horario_agendado: null,
  recorrencia: null,
  lembretes: "[]",
  tags: '["casa"]',
  concluida_em: null,
  adiamentos: 0,
  adiada_ate: null,
  ordem: "a0",
  apagado_em: null,
};

const tarefa = (mudar: Partial<Tarefa> = {}): Tarefa => ({ ...tarefaDaLinha(linha), ...mudar });

describe("tarefaDaLinha", () => {
  it("converte colunas e JSON", () => {
    expect(tarefaDaLinha({ ...linha, recorrencia: '{"tipo":"frequencia"}' })).toMatchObject({
      areaId: AREA_PESSOAL_ID,
      quando: "hoje",
      tags: ["casa"],
      lembretes: [],
      recorrencia: { tipo: "frequencia" },
      concluidaEm: null,
    });
  });

  it("quando desconhecido vira nulo", () => {
    expect(tarefaDaLinha({ ...linha, quando: "ontem" }).quando).toBeNull();
  });
});

describe("novaTarefa", () => {
  it("nasce no espaço padrão, com título limpo, área e ordem", () => {
    expect(
      novaTarefa({ titulo: "  Comprar pão ", areaId: AREA_TRABALHO_ID, ordem: chaveEntre(null, null) }),
    ).toEqual({
      espaco_id: ESPACO_PADRAO_ID,
      area_id: AREA_TRABALHO_ID,
      titulo: "Comprar pão",
      ordem: "a0",
    });
  });

  it("grava notas só se tiverem conteúdo", () => {
    expect(novaTarefa({ titulo: "x", areaId: AREA_PESSOAL_ID, ordem: "a0", notas: "  " })).not.toHaveProperty(
      "notas",
    );
    expect(novaTarefa({ titulo: "x", areaId: AREA_PESSOAL_ID, ordem: "a0", notas: "detalhe" })).toMatchObject(
      {
        notas: "detalhe",
      },
    );
  });

  it("recusa título vazio, sem área ou ordem inválida", () => {
    expect(() => novaTarefa({ titulo: "   ", areaId: AREA_PESSOAL_ID, ordem: "a0" })).toThrow(ErroDominio);
    expect(() => novaTarefa({ titulo: "x", areaId: "", ordem: "a0" })).toThrow(ErroDominio);
    expect(() => novaTarefa({ titulo: "x", areaId: AREA_PESSOAL_ID, ordem: "a00" })).toThrow(/ordem/);
  });

  it("a mensagem de erro não repete o que o usuário escreveu", () => {
    expect(() => novaTarefa({ titulo: "segredo", areaId: "segredo", ordem: "a0" })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining("segredo") }),
    );
  });
});

describe("edicao", () => {
  it("devolve só o que muda, com nomes de coluna", () => {
    expect(edicao(tarefa(), { titulo: "Louça ", notas: "com detergente", areaId: AREA_TRABALHO_ID })).toEqual(
      {
        titulo: "Louça",
        notas: "com detergente",
        area_id: AREA_TRABALHO_ID,
      },
    );
  });

  it("nada muda: null (não grava operação à toa)", () => {
    expect(edicao(tarefa(), { titulo: " Lavar a louça ", notas: "", areaId: AREA_PESSOAL_ID })).toBeNull();
    expect(edicao(tarefa(), {})).toBeNull();
  });

  it("trocar o quando à mão cancela o adiamento pendente (T2.9)", () => {
    const adiada = tarefa({ quando: "hoje", adiadaAte: "2026-12-18", adiamentos: 3 });
    expect(edicao(adiada, { quando: "algum_dia" })).toEqual({ quando: "algum_dia", adiada_ate: null });
    expect(edicao(adiada, { quando: "hoje" })).toBeNull();
    expect(edicao(tarefa(), { quando: "semana" })).toEqual({ quando: "semana" });
  });

  it("apagar as notas grava nulo", () => {
    expect(edicao(tarefa({ notas: "algo" }), { notas: "  " })).toEqual({ notas: null });
  });

  it("recorrência: valida, normaliza e só grava se mudar", () => {
    const dia10 = { tipo: "data_fixa", inicio: "2026-12-17", regra: { freq: "mensal", dia: 10 } } as const;
    expect(edicao(tarefa(), { recorrencia: dia10 })).toEqual({ recorrencia: dia10 });
    expect(edicao(tarefa({ recorrencia: dia10 }), { recorrencia: { ...dia10 } })).toBeNull();
    expect(edicao(tarefa({ recorrencia: dia10 }), { recorrencia: null })).toEqual({ recorrencia: null });
    expect(() => edicao(tarefa(), { recorrencia: { ...dia10, regra: { freq: "mensal", dia: 0 } } })).toThrow(
      ErroDominio,
    );
  });

  it("recusa título vazio e tarefa apagada", () => {
    expect(() => edicao(tarefa(), { titulo: "" })).toThrow(ErroDominio);
    expect(() => edicao(tarefa({ apagadoEm: AGORA }), { titulo: "x" })).toThrow(ErroDominio);
  });
});

describe("edicao de quando, prazo e ordem", () => {
  it("troca e tira o quando", () => {
    expect(edicao(tarefa(), { quando: "semana" })).toEqual({ quando: "semana" });
    expect(edicao(tarefa(), { quando: null })).toEqual({ quando: null });
    expect(edicao(tarefa(), { quando: "hoje" })).toBeNull();
  });

  it("recusa quando fora da lista", () => {
    expect(() => edicao(tarefa(), { quando: "amanha" as never })).toThrow(TypeError);
  });

  it("prazo: data sem hora, ou nulo para tirar", () => {
    expect(edicao(tarefa(), { prazo: "2026-12-18" })).toEqual({ prazo: "2026-12-18" });
    expect(edicao(tarefa({ prazo: "2026-12-18" }), { prazo: null })).toEqual({ prazo: null });
    expect(edicao(tarefa({ prazo: "2026-12-18" }), { prazo: "2026-12-18" })).toBeNull();
  });

  it("recusa prazo que não é data", () => {
    for (const prazo of ["2026-02-30", "18/12/2026", "2026-12-18T10:00"]) {
      expect(() => edicao(tarefa(), { prazo })).toThrow(ErroDominio);
    }
  });

  it("ordem: só chave válida", () => {
    const nova = chaveEntre("a0", null);
    expect(edicao(tarefa(), { ordem: nova })).toEqual({ ordem: nova });
    expect(() => edicao(tarefa(), { ordem: "" })).toThrow(TypeError);
  });
});

describe("concluir, desfazer e apagar", () => {
  it("concluir marca a hora e desfazer limpa", () => {
    expect(conclusao(tarefa(), AGORA)).toEqual({ concluida_em: AGORA });
    expect(desfazerConclusao(tarefa({ concluidaEm: AGORA }))).toEqual({ concluida_em: null });
  });

  it("repetir não muda nada", () => {
    expect(conclusao(tarefa({ concluidaEm: AGORA }), AGORA + 1)).toBeNull();
    expect(desfazerConclusao(tarefa())).toBeNull();
    expect(apagamento(tarefa({ apagadoEm: AGORA }), AGORA + 1)).toBeNull();
  });

  it("apagar é lógico, inclusive de tarefa concluída", () => {
    expect(apagamento(tarefa({ concluidaEm: AGORA }), AGORA + 1)).toEqual({ apagado_em: AGORA + 1 });
  });

  it("não conclui nem desfaz tarefa apagada", () => {
    expect(() => conclusao(tarefa({ apagadoEm: AGORA }), AGORA)).toThrow(ErroDominio);
    expect(() => desfazerConclusao(tarefa({ apagadoEm: AGORA, concluidaEm: AGORA }))).toThrow(ErroDominio);
  });
});
