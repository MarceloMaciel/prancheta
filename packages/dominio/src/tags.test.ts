import { describe, expect, it } from "vitest";
import { ErroDominio } from "./erros";
import { AREA_PESSOAL_ID, AREA_TRABALHO_ID, ESPACO_PADRAO_ID } from "./esquema";
import { naCaixaDeEntrada } from "./lista";
import { filtrarPorTag, inclusaoDeTag, retiradaDeTag, tagsEmUso, validarTag } from "./tags";
import type { Tarefa } from "./tarefa";

const tarefa = (tags: string[], mudar: Partial<Tarefa> = {}): Tarefa => ({
  id: "0193a1b2-0000-7000-8000-0000000000aa",
  espacoId: ESPACO_PADRAO_ID,
  areaId: AREA_PESSOAL_ID,
  titulo: "Comprar remédio",
  notas: null,
  quando: null,
  prazo: null,
  horarioAgendado: null,
  recorrencia: null,
  lembretes: [],
  tags,
  concluidaEm: null,
  adiamentos: 0,
  adiadaAte: null,
  ordem: "a0",
  apagadoEm: null,
  ...mudar,
});

describe("validarTag", () => {
  it("tira o # e os espaços a mais, e mantém a grafia", () => {
    expect(validarTag("  ##  Casa   nova ")).toBe("Casa nova");
  });

  it("recusa vazia e longa demais", () => {
    expect(() => validarTag(" # ")).toThrow(ErroDominio);
    expect(validarTag("a".repeat(30))).toHaveLength(30);
    expect(() => validarTag("a".repeat(31))).toThrow(ErroDominio);
  });
});

describe("inclusaoDeTag e retiradaDeTag", () => {
  it("põe no fim", () => {
    expect(inclusaoDeTag(tarefa(["casa"]), "#mercado", [])).toEqual({ tags: ["casa", "mercado"] });
  });

  it("usa a grafia que já existe em outra tarefa", () => {
    expect(inclusaoDeTag(tarefa([]), "medico", ["Médico"])).toEqual({ tags: ["Médico"] });
  });

  it("a que a tarefa já tem não muda nada, mesmo com outra grafia", () => {
    expect(inclusaoDeTag(tarefa(["Médico"]), "#MEDICO", [])).toBeNull();
  });

  it("tira só a tag pedida; a que não existe não muda nada", () => {
    expect(retiradaDeTag(tarefa(["casa", "Médico"]), "medico")).toEqual({ tags: ["casa"] });
    expect(retiradaDeTag(tarefa(["casa"]), "mercado")).toBeNull();
  });

  it("recusa a tarefa apagada", () => {
    expect(() => inclusaoDeTag(tarefa([], { apagadoEm: 1 }), "casa", [])).toThrow(ErroDominio);
    expect(() => retiradaDeTag(tarefa(["casa"], { apagadoEm: 1 }), "casa")).toThrow(ErroDominio);
  });

  it("etiquetar não tira da Caixa de entrada: tag não é decisão de quando", () => {
    expect(naCaixaDeEntrada(tarefa(["casa"]))).toBe(true);
  });
});

describe("tagsEmUso e filtrarPorTag", () => {
  const pessoal = tarefa(["Médico", "casa"]);
  const trabalho = tarefa(["medico", "água"], { areaId: AREA_TRABALHO_ID });
  const sem = tarefa([]);

  it("lista sem repetir, em ordem alfabética do português", () => {
    expect(tagsEmUso([pessoal, trabalho, sem])).toEqual(["água", "casa", "Médico"]);
  });

  it("a tag cruza áreas e ignora acento e caixa", () => {
    expect(filtrarPorTag([pessoal, trabalho, sem], "Médico")).toEqual([pessoal, trabalho]);
  });
});
