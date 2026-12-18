// Ocorrência (arquitetura §3.2, §3.8): uma conclusão de uma tarefa recorrente.
//
// Na `apos_conclusao` (T2.6) e na `frequencia` (T2.7), cada conclusão é uma ocorrência nova, com
// UUIDv7 e `referencia` = dia em que foi feita; a próxima data e o progresso saem da leitura.
// Desfazer apaga logicamente a ocorrência (invariante 2).
//
// Na `data_fixa` (T2.8), o app cria a ocorrência de cada data sozinho, com ID determinístico
// (UUIDv5 de `tarefaId + referencia`), para dois aparelhos não criarem a mesma duas vezes. A atual
// é a da data mais recente até hoje e vale até a próxima chegar; as anteriores não feitas são
// arquivadas em silêncio (invariante 6). Desfazer limpa `concluidaEm` e a linha é reaproveitada.
//
// Funções puras, como em `tarefa.ts`: devolvem os campos a gravar, ou `null` se nada muda.

import { ErroDominio } from "./erros";
import {
  type DataLocal,
  dataFixaAnterior,
  ehDataLocal,
  proximaDataFixa,
  type Recorrencia,
  type RecorrenciaDataFixa,
  somarDias,
  validarRecorrencia,
} from "./recorrencia";
import type { Tarefa } from "./tarefa";
import { type Uuid, uuidv5 } from "./uuid";

export interface Ocorrencia {
  id: Uuid;
  tarefaId: Uuid;
  /** Dia (`2026-12-17`), dia e hora (`2026-12-17T08:00`), período (`2026-W51`) ou `unica`. */
  referencia: string;
  /** ms Unix: quando a conclusão foi registrada (não o dia em que foi feita). */
  concluidaEm: number | null;
  /** ms Unix */
  arquivadaEm: number | null;
  /** ms Unix */
  apagadoEm: number | null;
}

export interface LinhaOcorrencia {
  id: string;
  tarefa_id: string;
  referencia: string;
  concluida_em: number | null;
  arquivada_em: number | null;
  apagado_em: number | null;
}

export type CamposOcorrencia = Partial<Record<keyof Omit<LinhaOcorrencia, "id">, string | number | null>>;

export function ocorrenciaDaLinha(linha: LinhaOcorrencia): Ocorrencia {
  return {
    id: linha.id,
    tarefaId: linha.tarefa_id,
    referencia: linha.referencia,
    concluidaEm: linha.concluida_em,
    arquivadaEm: linha.arquivada_em,
    apagadoEm: linha.apagado_em,
  };
}

/**
 * Recorrência da tarefa, ou `null` se não tem. Um valor que não passa na validação (vindo da
 * sync de uma versão mais nova, por exemplo) também vira `null`, sem mudar o dado gravado.
 */
export function recorrenciaDaTarefa(tarefa: Tarefa): Recorrencia | null {
  if (tarefa.recorrencia === null || tarefa.recorrencia === undefined) return null;
  try {
    return validarRecorrencia(tarefa.recorrencia);
  } catch {
    return null;
  }
}

/**
 * Como a tarefa se conclui: marcando a própria tarefa (avulsa), com uma ocorrência nova por
 * conclusão (`apos_conclusao`, `frequencia`) ou na ocorrência da data (`data_fixa`).
 */
export type ModoConclusao = "tarefa" | "nova_ocorrencia" | "ocorrencia_da_data";

export function modoDeConclusao(tarefa: Tarefa): ModoConclusao {
  switch (recorrenciaDaTarefa(tarefa)?.tipo) {
    case "apos_conclusao":
    case "frequencia":
      return "nova_ocorrencia";
    case "data_fixa":
      return "ocorrencia_da_data";
    default:
      return "tarefa";
  }
}

/** Concluir grava em ocorrência (e nunca marca a tarefa) quando a tarefa é recorrente. */
export function concluiPorOcorrencia(tarefa: Tarefa): boolean {
  return modoDeConclusao(tarefa) !== "tarefa";
}

export interface DadosConclusao {
  /** Dia em que foi feita ("fiz ontem"); hoje, se o usuário não disser. */
  feitaEm: DataLocal;
  /** Hoje no fuso do aparelho, para recusar uma data no futuro. */
  hoje: DataLocal;
  /** ms Unix: quando a conclusão está sendo registrada. */
  agora: number;
}

/** Campos da ocorrência nova de uma conclusão (T2.6, T2.7). */
export function novaConclusao(tarefa: Tarefa, dados: DadosConclusao): CamposOcorrencia {
  if (tarefa.apagadoEm !== null) throw new ErroDominio("Essa tarefa foi apagada.");
  if (modoDeConclusao(tarefa) !== "nova_ocorrencia")
    throw new TypeError("a tarefa não se conclui por ocorrência nova");
  if (!ehDataLocal(dados.feitaEm)) throw new TypeError(`data inválida: ${dados.feitaEm}`);
  if (dados.feitaEm > dados.hoje) throw new ErroDominio("Não dá para concluir num dia que ainda não chegou.");
  return { tarefa_id: tarefa.id, referencia: dados.feitaEm, concluida_em: dados.agora };
}

/**
 * Desfazer a conclusão. Ocorrência nova (UUIDv7): apaga logicamente. Ocorrência da data (ID
 * determinístico): limpa `concluidaEm`, para a mesma linha voltar a valer. De novo: nada muda.
 */
export function desfazerOcorrencia(
  tarefa: Tarefa,
  ocorrencia: Ocorrencia,
  agora: number,
): CamposOcorrencia | null {
  if (modoDeConclusao(tarefa) === "ocorrencia_da_data") {
    return ocorrencia.concluidaEm === null ? null : { concluida_em: null };
  }
  return ocorrencia.apagadoEm === null ? { apagado_em: agora } : null;
}

/** Dias em que foi feita: das ocorrências concluídas e não apagadas (conclusão desfeita não conta). */
export function diasFeitos(ocorrencias: readonly Ocorrencia[]): DataLocal[] {
  return ocorrencias
    .filter((o) => o.apagadoEm === null && o.concluidaEm !== null && ehDataLocal(o.referencia))
    .map((o) => o.referencia);
}

/** Dia da conclusão mais recente, ou `null` se nunca foi feita. */
export function ultimaVez(ocorrencias: readonly Ocorrencia[]): DataLocal | null {
  let ultima: DataLocal | null = null;
  for (const dia of diasFeitos(ocorrencias)) if (ultima === null || dia > ultima) ultima = dia;
  return ultima;
}

// --- Data fixa (T2.8) -------------------------------------------------------------------------

/** Namespace fixo dos IDs determinísticos de ocorrência. Nunca muda: mudar duplica ocorrências. */
export const NAMESPACE_OCORRENCIA: Uuid = "6441e667-c35e-4836-bc12-8a30525b173a";

/** ID da ocorrência que o app cria sozinho: igual em todos os aparelhos. */
export function idDaOcorrencia(tarefaId: Uuid, referencia: string): Uuid {
  return uuidv5(NAMESPACE_OCORRENCIA, `ocorrencia:${tarefaId}:${referencia}`);
}

export interface EscritaOcorrencia {
  id: Uuid;
  campos: CamposOcorrencia;
}

/** O que gravar para deixar as ocorrências em dia: no máximo uma criação e os arquivamentos. */
export interface AjusteOcorrencias {
  criar: EscritaOcorrencia | null;
  alterar: EscritaOcorrencia[];
}

function recorrenciaDataFixa(tarefa: Tarefa): RecorrenciaDataFixa | null {
  const rec = recorrenciaDaTarefa(tarefa);
  return rec?.tipo === "data_fixa" ? rec : null;
}

/**
 * Deixa só a ocorrência atual de uma tarefa de data fixa (T2.8): cria a da data mais recente até
 * hoje, se ainda não existe, e arquiva em silêncio as anteriores não feitas. Idempotente: rodar
 * de novo com o resultado gravado não muda nada. Outros tipos e tarefa apagada: nada a fazer.
 *
 * `ocorrencias` são todas as da tarefa, em qualquer estado (apagadas e arquivadas incluídas).
 */
export function garantirOcorrenciaAtual(
  tarefa: Tarefa,
  ocorrencias: readonly Ocorrencia[],
  hoje: DataLocal,
  agora: number,
): AjusteOcorrencias {
  const ajuste: AjusteOcorrencias = { criar: null, alterar: [] };
  const rec = recorrenciaDataFixa(tarefa);
  if (!rec || tarefa.apagadoEm !== null) return ajuste;

  const atual = dataFixaAnterior(rec, hoje);
  for (const o of ocorrencias) {
    const pendente = o.apagadoEm === null && o.arquivadaEm === null && o.concluidaEm === null;
    if (pendente && ehDataLocal(o.referencia) && (atual === null || o.referencia < atual)) {
      ajuste.alterar.push({ id: o.id, campos: { arquivada_em: agora } });
    }
  }
  if (atual !== null) {
    const id = idDaOcorrencia(tarefa.id, atual);
    if (!ocorrencias.some((o) => o.id === id)) {
      ajuste.criar = { id, campos: { tarefa_id: tarefa.id, referencia: atual } };
    }
  }
  return ajuste;
}

function concluida(ocorrencias: readonly Ocorrencia[], id: Uuid): boolean {
  return ocorrencias.some((o) => o.id === id && o.concluidaEm !== null && o.apagadoEm === null);
}

/**
 * Concluir uma tarefa de data fixa: conclui a ocorrência atual; se ela já está feita, adianta a
 * próxima (pagar a conta de janeiro em dezembro). Uma só para a frente. `null` se não há o que
 * concluir (a próxima também já foi feita, ou a recorrência terminou).
 */
export function conclusaoDataFixa(
  tarefa: Tarefa,
  ocorrencias: readonly Ocorrencia[],
  hoje: DataLocal,
  agora: number,
): { criar: boolean; escrita: EscritaOcorrencia } | null {
  if (tarefa.apagadoEm !== null) throw new ErroDominio("Essa tarefa foi apagada.");
  const rec = recorrenciaDataFixa(tarefa);
  if (!rec) throw new TypeError("a tarefa não é de data fixa");

  const atual = dataFixaAnterior(rec, hoje);
  let alvo: DataLocal | null = atual;
  if (alvo === null || concluida(ocorrencias, idDaOcorrencia(tarefa.id, alvo))) {
    alvo = proximaDataFixa(rec, atual === null ? hoje : somarDias(atual, 1));
    if (alvo === null || concluida(ocorrencias, idDaOcorrencia(tarefa.id, alvo))) return null;
  }
  const id = idDaOcorrencia(tarefa.id, alvo);
  const existente = ocorrencias.find((o) => o.id === id);
  if (!existente) {
    return {
      criar: true,
      escrita: { id, campos: { tarefa_id: tarefa.id, referencia: alvo, concluida_em: agora } },
    };
  }
  // Só os campos que mudam: a linha pode ter sido arquivada ou desfeita antes.
  const campos: CamposOcorrencia = { concluida_em: agora };
  if (existente.arquivadaEm !== null) campos.arquivada_em = null;
  if (existente.apagadoEm !== null) campos.apagado_em = null;
  return { criar: false, escrita: { id, campos } };
}
