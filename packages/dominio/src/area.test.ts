import { describe, expect, it } from "vitest";
import {
  type Area,
  areaDaLinha,
  areaDeExibicao,
  arquivamento,
  desarquivamento,
  edicaoDeArea,
  type FiltroArea,
  novaArea,
  passaNoFiltro,
  termoDeArea,
  trocaDeAreaPadrao,
} from "./area";
import { ErroDominio } from "./erros";
import { AREA_PESSOAL_ID, AREA_TRABALHO_ID } from "./esquema";

const ESTUDO_ID = "0193a1b2-0000-7000-8000-0000000000e1";
const DESCONHECIDA_ID = "0193a1b2-0000-7000-8000-0000000000ff";
const AGORA = 1_765_584_000_000;

// Iguais à semente da migração v1.
const pessoal: Area = {
  id: AREA_PESSOAL_ID,
  nome: "Pessoal",
  cor: "area.1",
  icone: null,
  apelidos: ["pessoal"],
  ordem: "a0",
  arquivadaEm: null,
};
const trabalho: Area = {
  ...pessoal,
  id: AREA_TRABALHO_ID,
  nome: "Trabalho",
  cor: "area.2",
  apelidos: ["trabalho"],
  ordem: "a1",
};
const estudo: Area = {
  ...pessoal,
  id: ESTUDO_ID,
  nome: "Estudo",
  cor: "area.3",
  apelidos: ["faculdade"],
  ordem: "a2",
};
const areas = [pessoal, trabalho, estudo];

describe("areaDaLinha e termoDeArea", () => {
  it("converte a linha", () => {
    expect(
      areaDaLinha({
        id: AREA_PESSOAL_ID,
        nome: "Pessoal",
        cor: "area.1",
        icone: null,
        apelidos: '["pessoal"]',
        ordem: "a0",
        arquivada_em: null,
      }),
    ).toEqual(pessoal);
  });

  it("compara sem #, acento, caixa e espaços", () => {
    expect(termoDeArea("  #Estúdio ")).toBe("estudio");
  });
});

describe("novaArea", () => {
  it("cria com nome limpo, cor da lista e apelidos normalizados", () => {
    expect(
      novaArea({ nome: " Casa ", cor: "area.4", apelidos: ["#Lar", "lar", " "], ordem: "a3" }, areas),
    ).toEqual({
      nome: "Casa",
      cor: "area.4",
      apelidos: ["lar"],
      ordem: "a3",
    });
  });

  it("recusa nome vazio, cor fora da lista e nome ou apelido de outra área ativa", () => {
    expect(() => novaArea({ nome: " ", cor: "area.4", ordem: "a3" }, areas)).toThrow(ErroDominio);
    expect(() => novaArea({ nome: "Casa", cor: "#ff0000", ordem: "a3" }, areas)).toThrow(ErroDominio);
    expect(() => novaArea({ nome: "trabalho", cor: "area.4", ordem: "a3" }, areas)).toThrow(ErroDominio);
    expect(() =>
      novaArea({ nome: "Casa", cor: "area.4", apelidos: ["Faculdade"], ordem: "a3" }, areas),
    ).toThrow(ErroDominio);
  });

  it("nome de área arquivada pode ser reusado", () => {
    const arquivada = { ...estudo, arquivadaEm: AGORA };
    expect(
      novaArea({ nome: "Estudo", cor: "area.3", ordem: "a3" }, [pessoal, trabalho, arquivada]),
    ).toMatchObject({
      nome: "Estudo",
    });
  });
});

describe("edicaoDeArea", () => {
  it("renomeia, troca cor e apelidos, só o que muda", () => {
    expect(
      edicaoDeArea(estudo, { nome: "Estudos", cor: "area.5", apelidos: ["faculdade", "curso"] }, areas),
    ).toEqual({
      nome: "Estudos",
      cor: "area.5",
      apelidos: ["faculdade", "curso"],
    });
    expect(
      edicaoDeArea(estudo, { nome: " Estudo ", cor: "area.3", apelidos: ["#Faculdade"] }, areas),
    ).toBeNull();
  });

  it("pode renomear Pessoal (a semente não é especial)", () => {
    expect(edicaoDeArea(pessoal, { nome: "Casa" }, areas)).toEqual({ nome: "Casa" });
  });

  it("recusa apelido que outra área ativa usa como nome", () => {
    expect(() => edicaoDeArea(estudo, { apelidos: ["Trabalho"] }, areas)).toThrow(ErroDominio);
  });
});

describe("arquivar e desarquivar", () => {
  it("arquiva uma área que não é a padrão", () => {
    expect(arquivamento(estudo, AREA_PESSOAL_ID, areas, AGORA)).toEqual({ arquivada_em: AGORA });
    expect(arquivamento({ ...estudo, arquivadaEm: AGORA }, AREA_PESSOAL_ID, areas, AGORA + 1)).toBeNull();
  });

  it("a área padrão não arquiva", () => {
    expect(() => arquivamento(pessoal, AREA_PESSOAL_ID, areas, AGORA)).toThrow(/área padrão/);
  });

  it("sempre sobra uma área ativa", () => {
    const so = [pessoal, { ...trabalho, arquivadaEm: AGORA }];
    expect(() => arquivamento(pessoal, AREA_TRABALHO_ID, so, AGORA)).toThrow(/pelo menos uma/);
  });

  it("desarquivar volta; recusa se outra ativa tomou o nome", () => {
    const arquivada = { ...estudo, arquivadaEm: AGORA };
    expect(desarquivamento(arquivada, [pessoal, trabalho, arquivada])).toEqual({ arquivada_em: null });
    expect(desarquivamento(estudo, areas)).toBeNull();
    const outra = { ...estudo, id: DESCONHECIDA_ID, arquivadaEm: null };
    expect(() => desarquivamento(arquivada, [pessoal, trabalho, arquivada, outra])).toThrow(ErroDominio);
  });
});

describe("trocaDeAreaPadrao", () => {
  it("troca para uma área ativa", () => {
    expect(trocaDeAreaPadrao(AREA_PESSOAL_ID, AREA_TRABALHO_ID, areas)).toEqual({
      area_padrao_id: AREA_TRABALHO_ID,
    });
    expect(trocaDeAreaPadrao(AREA_PESSOAL_ID, AREA_PESSOAL_ID, areas)).toBeNull();
  });

  it("recusa área arquivada ou inexistente", () => {
    expect(() =>
      trocaDeAreaPadrao(AREA_PESSOAL_ID, ESTUDO_ID, [pessoal, trabalho, { ...estudo, arquivadaEm: AGORA }]),
    ).toThrow(ErroDominio);
    expect(() => trocaDeAreaPadrao(AREA_PESSOAL_ID, DESCONHECIDA_ID, areas)).toThrow(ErroDominio);
  });
});

describe("exibição e filtro", () => {
  const tudo: FiltroArea = { tipo: "tudo" };
  const soTrabalho: FiltroArea = { tipo: "area", areaId: AREA_TRABALHO_ID };

  it("item com área desconhecida aparece na área padrão, sem mudar o dado", () => {
    const areaId = DESCONHECIDA_ID;
    expect(areaDeExibicao(areaId, areas, AREA_TRABALHO_ID)?.id).toBe(AREA_TRABALHO_ID);
    expect(passaNoFiltro(areaId, soTrabalho, areas, AREA_TRABALHO_ID)).toBe(true);
    expect(areaId).toBe(DESCONHECIDA_ID);
  });

  it("filtro Tudo mostra todas as ativas; filtro de área só a dela", () => {
    expect(passaNoFiltro(AREA_PESSOAL_ID, tudo, areas, AREA_PESSOAL_ID)).toBe(true);
    expect(passaNoFiltro(AREA_PESSOAL_ID, soTrabalho, areas, AREA_PESSOAL_ID)).toBe(false);
    expect(passaNoFiltro(AREA_TRABALHO_ID, soTrabalho, areas, AREA_PESSOAL_ID)).toBe(true);
  });

  it("área arquivada esconde os itens de todos os filtros; desarquivar traz de volta", () => {
    const arquivadas = [pessoal, trabalho, { ...estudo, arquivadaEm: AGORA }];
    expect(passaNoFiltro(ESTUDO_ID, tudo, arquivadas, AREA_PESSOAL_ID)).toBe(false);
    expect(passaNoFiltro(ESTUDO_ID, { tipo: "area", areaId: ESTUDO_ID }, arquivadas, AREA_PESSOAL_ID)).toBe(
      false,
    );
    expect(passaNoFiltro(ESTUDO_ID, tudo, areas, AREA_PESSOAL_ID)).toBe(true);
  });
});
