// Tarefa (arquitetura §3.2): tipo, leitura da linha do banco e regras das escritas da T2.1.
//
// Funções puras: recebem o estado atual e devolvem os campos a gravar (nomes de coluna), ou
// `null` quando não há nada a mudar. Quem grava é a camada de operações (invariante 1).

import { ErroDominio } from "./erros";
import { ESPACO_PADRAO_ID } from "./esquema";
import { concluiPorOcorrencia } from "./ocorrencia";
import { type ChaveOrdem, ehChaveOrdemValida } from "./ordem";
import { type DataLocal, ehDataLocal, type Recorrencia, validarRecorrencia } from "./recorrencia";
import { validarTag } from "./tags";
import { ehUuidV7, type Uuid } from "./uuid";

export const QUANDO = ["hoje", "semana", "algum_dia"] as const;
export type Quando = (typeof QUANDO)[number];

export interface Tarefa {
  id: Uuid;
  espacoId: Uuid;
  areaId: Uuid;
  titulo: string;
  notas: string | null;
  quando: Quando | null;
  prazo: string | null;
  horarioAgendado: string | null;
  recorrencia: unknown;
  lembretes: unknown[];
  tags: string[];
  /** ms Unix */
  concluidaEm: number | null;
  adiamentos: number;
  /** Adiada até esta data local (T2.9): até lá some de Hoje e de Esta semana. */
  adiadaAte: DataLocal | null;
  ordem: ChaveOrdem;
  /** ms Unix */
  apagadoEm: number | null;
}

/** Linha da tabela `tarefa` como o SQLite devolve (listas e recorrência em texto JSON). */
export interface LinhaTarefa {
  id: string;
  espaco_id: string;
  area_id: string;
  titulo: string;
  notas: string | null;
  quando: string | null;
  prazo: string | null;
  horario_agendado: string | null;
  recorrencia: string | null;
  lembretes: string;
  tags: string;
  concluida_em: number | null;
  adiamentos: number;
  adiada_ate: string | null;
  ordem: string;
  apagado_em: number | null;
}

/** Campos a gravar numa escrita de tarefa, com os nomes das colunas. */
export type CamposTarefa = Partial<
  Record<keyof Omit<LinhaTarefa, "id">, string | number | null | readonly unknown[] | Recorrencia>
>;

export function tarefaDaLinha(linha: LinhaTarefa): Tarefa {
  return {
    id: linha.id,
    espacoId: linha.espaco_id,
    areaId: linha.area_id,
    titulo: linha.titulo,
    notas: linha.notas,
    quando: (QUANDO as readonly string[]).includes(linha.quando ?? "") ? (linha.quando as Quando) : null,
    prazo: linha.prazo,
    horarioAgendado: linha.horario_agendado,
    recorrencia: linha.recorrencia === null ? null : JSON.parse(linha.recorrencia),
    lembretes: JSON.parse(linha.lembretes),
    tags: JSON.parse(linha.tags),
    concluidaEm: linha.concluida_em,
    adiamentos: linha.adiamentos,
    adiadaAte: ehDataLocal(linha.adiada_ate) ? linha.adiada_ate : null,
    ordem: linha.ordem,
    apagadoEm: linha.apagado_em,
  };
}

/** Título sem espaços nas pontas; vazio é recusado. */
export function validarTitulo(titulo: string): string {
  const limpo = titulo.trim();
  if (limpo === "") throw new ErroDominio("A tarefa precisa de um título.");
  return limpo;
}

/** Notas em branco viram ausência de notas. */
function normalizarNotas(notas: string | null): string | null {
  return notas === null || notas.trim() === "" ? null : notas;
}

function validarArea(areaId: string): Uuid {
  if (!ehUuidV7(areaId)) throw new ErroDominio("Escolha uma área para a tarefa.");
  return areaId;
}

function validarOrdem(ordem: string): ChaveOrdem {
  if (!ehChaveOrdemValida(ordem)) throw new TypeError(`chave de ordem inválida: ${ordem}`);
  return ordem;
}

export interface DadosNovaTarefa {
  titulo: string;
  /** Na interface, vem da área padrão (`configuracao.area_padrao_id`) se o usuário não trocar. */
  areaId: Uuid;
  ordem: ChaveOrdem;
  notas?: string | null;
  /** As partes de uma tarefa quebrada (T2.9) herdam o "quando" da original. */
  quando?: Quando | null;
  /** As partes de uma tarefa quebrada também herdam as tags (T2.10). */
  tags?: readonly string[];
}

/** Campos da criação. Tudo que não vem aqui fica no padrão do banco (sem quando, sem prazo…). */
export function novaTarefa(dados: DadosNovaTarefa): CamposTarefa {
  const campos: CamposTarefa = {
    espaco_id: ESPACO_PADRAO_ID,
    area_id: validarArea(dados.areaId),
    titulo: validarTitulo(dados.titulo),
    ordem: validarOrdem(dados.ordem),
  };
  const notas = normalizarNotas(dados.notas ?? null);
  if (notas !== null) campos.notas = notas;
  const quando = validarQuando(dados.quando ?? null);
  if (quando !== null) campos.quando = quando;
  if (dados.tags && dados.tags.length > 0) campos.tags = dados.tags.map(validarTag);
  return campos;
}

export interface EdicaoTarefa {
  titulo?: string;
  notas?: string | null;
  areaId?: Uuid;
  /** `null` tira a repetição. */
  recorrencia?: Recorrencia | null;
  /** `null` tira o "quando" (sem prazo e sem repetição, a tarefa volta para a Caixa de entrada). */
  quando?: Quando | null;
  /** Data sem hora (`2026-12-18`); `null` tira o prazo. */
  prazo?: DataLocal | null;
  /** Nova posição na lista (reordenar), calculada com `chaveParaMover`. */
  ordem?: ChaveOrdem;
}

function validarQuando(quando: Quando | null): Quando | null {
  if (quando !== null && !(QUANDO as readonly string[]).includes(quando)) {
    throw new TypeError(`quando inválido: ${String(quando)}`);
  }
  return quando;
}

function validarPrazo(prazo: DataLocal | null): DataLocal | null {
  if (prazo !== null && !ehDataLocal(prazo)) throw new ErroDominio("Esse prazo não é uma data válida.");
  return prazo;
}

function exigirNaoApagada(tarefa: Tarefa): void {
  if (tarefa.apagadoEm !== null) throw new ErroDominio("Essa tarefa foi apagada.");
}

/** Só os campos que mudam de fato; `null` se nada muda. */
export function edicao(tarefa: Tarefa, mudancas: EdicaoTarefa): CamposTarefa | null {
  exigirNaoApagada(tarefa);
  const campos: CamposTarefa = {};
  if (mudancas.titulo !== undefined) {
    const titulo = validarTitulo(mudancas.titulo);
    if (titulo !== tarefa.titulo) campos.titulo = titulo;
  }
  if (mudancas.notas !== undefined) {
    const notas = normalizarNotas(mudancas.notas);
    if (notas !== tarefa.notas) campos.notas = notas;
  }
  if (mudancas.areaId !== undefined) {
    const areaId = validarArea(mudancas.areaId);
    if (areaId !== tarefa.areaId) campos.area_id = areaId;
  }
  if (mudancas.recorrencia !== undefined) {
    const recorrencia = mudancas.recorrencia === null ? null : validarRecorrencia(mudancas.recorrencia);
    if (JSON.stringify(recorrencia) !== JSON.stringify(tarefa.recorrencia)) campos.recorrencia = recorrencia;
  }
  if (mudancas.quando !== undefined) {
    const quando = validarQuando(mudancas.quando);
    if (quando !== tarefa.quando) {
      campos.quando = quando;
      // Escolher o "quando" à mão é decidir de novo: o adiamento pendente deixa de valer (T2.9).
      if (tarefa.adiadaAte !== null) campos.adiada_ate = null;
    }
  }
  if (mudancas.prazo !== undefined) {
    const prazo = validarPrazo(mudancas.prazo);
    if (prazo !== tarefa.prazo) campos.prazo = prazo;
  }
  if (mudancas.ordem !== undefined) {
    const ordem = validarOrdem(mudancas.ordem);
    if (ordem !== tarefa.ordem) campos.ordem = ordem;
  }
  return Object.keys(campos).length > 0 ? campos : null;
}

/**
 * Concluir marca a hora; concluir de novo não muda nada. A tarefa `apos_conclusao` ou
 * `frequencia` nunca fica concluída: cada conclusão é uma ocorrência (`novaConclusao`).
 */
export function conclusao(tarefa: Tarefa, agora: number): CamposTarefa | null {
  exigirNaoApagada(tarefa);
  if (concluiPorOcorrencia(tarefa)) throw new TypeError("essa tarefa se conclui por ocorrência");
  return tarefa.concluidaEm === null ? { concluida_em: agora } : null;
}

/** Desfazer a conclusão (o "Desfazer" do aviso). */
export function desfazerConclusao(tarefa: Tarefa): CamposTarefa | null {
  exigirNaoApagada(tarefa);
  return tarefa.concluidaEm === null ? null : { concluida_em: null };
}

/** Apagar é lógico (invariante 2); apagar de novo não muda nada. */
export function apagamento(tarefa: Tarefa, agora: number): CamposTarefa | null {
  return tarefa.apagadoEm === null ? { apagado_em: agora } : null;
}
