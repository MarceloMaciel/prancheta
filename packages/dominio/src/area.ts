// Área (arquitetura §3.5, T2.12): tipo, regras das escritas, área padrão e filtro.
//
// Funções puras, como em `tarefa.ts`: recebem o estado atual (a área e as outras áreas) e devolvem
// os campos a gravar, ou `null` quando não há nada a mudar. Área nunca é apagada, só arquivada.

import { ErroDominio } from "./erros";
import { type ChaveOrdem, ehChaveOrdemValida } from "./ordem";
import type { Uuid } from "./uuid";

/** Cores possíveis: tokens semânticos `cor.area.N` de `design/tokens`, que existem no claro e no escuro. */
export const CORES_AREA = ["area.1", "area.2", "area.3", "area.4", "area.5", "area.6"] as const;
export type CorArea = (typeof CORES_AREA)[number];

export interface Area {
  id: Uuid;
  nome: string;
  cor: string;
  icone: string | null;
  apelidos: string[];
  ordem: ChaveOrdem;
  /** ms Unix */
  arquivadaEm: number | null;
}

export interface LinhaArea {
  id: string;
  nome: string;
  cor: string;
  icone: string | null;
  apelidos: string;
  ordem: string;
  arquivada_em: number | null;
}

export type CamposArea = Partial<
  Record<keyof Omit<LinhaArea, "id">, string | number | null | readonly unknown[]>
>;

export function areaDaLinha(linha: LinhaArea): Area {
  return {
    id: linha.id,
    nome: linha.nome,
    cor: linha.cor,
    icone: linha.icone,
    apelidos: JSON.parse(linha.apelidos),
    ordem: linha.ordem,
    arquivadaEm: linha.arquivada_em,
  };
}

/**
 * Forma de comparar nomes e apelidos: sem `#`, sem acento, minúscula e sem espaços nas pontas.
 * O parser (C5.1) reconhece a área pelo nome ou por um apelido, então dois termos iguais nessa
 * forma, em duas áreas ativas, deixariam a menção ambígua.
 */
export function termoDeArea(texto: string): string {
  return texto.trim().replace(/^#+/, "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

function validarNome(nome: string): string {
  const limpo = nome.trim();
  if (limpo === "") throw new ErroDominio("A área precisa de um nome.");
  return limpo;
}

function validarCor(cor: string): CorArea {
  if (!(CORES_AREA as readonly string[]).includes(cor))
    throw new ErroDominio("Escolha uma das cores de área.");
  return cor as CorArea;
}

/** Apelidos gravados já na forma de comparação, sem vazios nem repetidos. */
function normalizarApelidos(apelidos: readonly string[]): string[] {
  return [...new Set(apelidos.map(termoDeArea).filter((a) => a !== ""))];
}

function termos(nome: string, apelidos: readonly string[]): Set<string> {
  return new Set([termoDeArea(nome), ...apelidos.map(termoDeArea)]);
}

/** Nome e apelidos não podem repetir os de outra área ativa. */
function exigirTermosLivres(
  id: Uuid | undefined,
  nome: string,
  apelidos: readonly string[],
  areas: readonly Area[],
): void {
  const meus = termos(nome, apelidos);
  for (const outra of areas) {
    if (outra.id === id || outra.arquivadaEm !== null) continue;
    for (const termo of termos(outra.nome, outra.apelidos)) {
      if (meus.has(termo)) throw new ErroDominio("Outra área ativa já usa esse nome ou apelido.");
    }
  }
}

export interface DadosNovaArea {
  nome: string;
  cor: string;
  apelidos?: readonly string[];
  ordem: ChaveOrdem;
}

export function novaArea(dados: DadosNovaArea, areas: readonly Area[]): CamposArea {
  const nome = validarNome(dados.nome);
  const apelidos = normalizarApelidos(dados.apelidos ?? []);
  exigirTermosLivres(undefined, nome, apelidos, areas);
  if (!ehChaveOrdemValida(dados.ordem)) throw new TypeError(`chave de ordem inválida: ${dados.ordem}`);
  return { nome, cor: validarCor(dados.cor), apelidos, ordem: dados.ordem };
}

export interface EdicaoArea {
  nome?: string;
  cor?: string;
  apelidos?: readonly string[];
}

/** Renomear, trocar a cor ou os apelidos. Só os campos que mudam; `null` se nada muda. */
export function edicaoDeArea(area: Area, mudancas: EdicaoArea, areas: readonly Area[]): CamposArea | null {
  const nome = mudancas.nome === undefined ? area.nome : validarNome(mudancas.nome);
  const apelidos = mudancas.apelidos === undefined ? area.apelidos : normalizarApelidos(mudancas.apelidos);
  if (area.arquivadaEm === null) exigirTermosLivres(area.id, nome, apelidos, areas);

  const campos: CamposArea = {};
  if (nome !== area.nome) campos.nome = nome;
  if (mudancas.cor !== undefined && validarCor(mudancas.cor) !== area.cor) campos.cor = mudancas.cor;
  if (JSON.stringify(apelidos) !== JSON.stringify(area.apelidos)) campos.apelidos = apelidos;
  return Object.keys(campos).length > 0 ? campos : null;
}

/** A área padrão não arquiva: antes, o usuário escolhe outra padrão. Sempre sobra uma ativa. */
export function arquivamento(
  area: Area,
  areaPadraoId: Uuid,
  areas: readonly Area[],
  agora: number,
): CamposArea | null {
  if (area.arquivadaEm !== null) return null;
  if (area.id === areaPadraoId) {
    throw new ErroDominio("Esta é a área padrão. Escolha outra área padrão antes de arquivar.");
  }
  if (!areas.some((a) => a.id !== area.id && a.arquivadaEm === null)) {
    throw new ErroDominio("É preciso ter pelo menos uma área ativa.");
  }
  return { arquivada_em: agora };
}

/** Desarquivar traz os itens de volta. Recusa se outra área ativa tomou o nome ou um apelido. */
export function desarquivamento(area: Area, areas: readonly Area[]): CamposArea | null {
  if (area.arquivadaEm === null) return null;
  exigirTermosLivres(area.id, area.nome, area.apelidos, areas);
  return { arquivada_em: null };
}

/** Nova área padrão (linha `configuracao`, sincronizada): tem de existir e estar ativa. */
export function trocaDeAreaPadrao(
  areaPadraoId: Uuid,
  novaId: Uuid,
  areas: readonly Area[],
): { area_padrao_id: Uuid } | null {
  if (novaId === areaPadraoId) return null;
  const nova = areas.find((a) => a.id === novaId);
  if (!nova || nova.arquivadaEm !== null) throw new ErroDominio("Escolha uma área ativa como padrão.");
  return { area_padrao_id: novaId };
}

/**
 * Área em que um item aparece. Área desconhecida (a sync ainda não trouxe) → área padrão, sem
 * mudar o dado gravado. Área arquivada → `undefined`: o item some de todos os filtros.
 */
export function areaDeExibicao(areaId: Uuid, areas: readonly Area[], areaPadraoId: Uuid): Area | undefined {
  const area = areas.find((a) => a.id === areaId) ?? areas.find((a) => a.id === areaPadraoId);
  return area?.arquivadaEm === null ? area : undefined;
}

/** Filtro de área (§3.5): Tudo ou uma área. Preferência do aparelho, fora da sync. */
export type FiltroArea = { tipo: "tudo" } | { tipo: "area"; areaId: Uuid };

export function passaNoFiltro(
  areaId: Uuid,
  filtro: FiltroArea,
  areas: readonly Area[],
  areaPadraoId: Uuid,
): boolean {
  const area = areaDeExibicao(areaId, areas, areaPadraoId);
  if (!area) return false;
  return filtro.tipo === "tudo" || area.id === filtro.areaId;
}
