// Ocorrência (arquitetura §3.2, §3.8): uma conclusão de uma tarefa recorrente.
//
// Na `apos_conclusao` (T2.6) e na `frequencia` (T2.7), cada conclusão é uma ocorrência nova, com
// UUIDv7 e `referencia` = dia em que foi feita; a próxima data e o progresso saem da leitura.
// ID determinístico fica só para as ocorrências que o app cria sozinho (data fixa na T2.8,
// avulsa `unica` na T2.13). Desfazer apaga logicamente a ocorrência (invariante 2).
//
// Funções puras, como em `tarefa.ts`: devolvem os campos a gravar, ou `null` se nada muda.

import { ErroDominio } from "./erros";
import { type DataLocal, ehDataLocal, type Recorrencia, validarRecorrencia } from "./recorrencia";
import type { Tarefa } from "./tarefa";
import type { Uuid } from "./uuid";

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

/** Concluir gera uma ocorrência (e não marca a tarefa) quando a próxima depende da conclusão. */
export function concluiPorOcorrencia(tarefa: Tarefa): boolean {
  const tipo = recorrenciaDaTarefa(tarefa)?.tipo;
  return tipo === "apos_conclusao" || tipo === "frequencia";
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
  if (!concluiPorOcorrencia(tarefa)) throw new TypeError("a tarefa não se conclui por ocorrência");
  if (!ehDataLocal(dados.feitaEm)) throw new TypeError(`data inválida: ${dados.feitaEm}`);
  if (dados.feitaEm > dados.hoje) throw new ErroDominio("Não dá para concluir num dia que ainda não chegou.");
  return { tarefa_id: tarefa.id, referencia: dados.feitaEm, concluida_em: dados.agora };
}

/** Desfazer a conclusão: apaga logicamente a ocorrência; desfazer de novo não muda nada. */
export function desfazerOcorrencia(ocorrencia: Ocorrencia, agora: number): CamposOcorrencia | null {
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
