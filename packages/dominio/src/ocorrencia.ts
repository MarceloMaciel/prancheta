// Ocorrência (arquitetura §3.2, §3.8): uma conclusão de uma tarefa. Toda conclusão gera uma.
//
// Na tarefa avulsa (T2.13), a conclusão marca a tarefa e grava a ocorrência `unica`, com ID
// determinístico: concluir de novo depois de desfazer reaproveita a mesma linha (e a nota dela).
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
import type { CamposTarefa, Tarefa } from "./tarefa";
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
  /** Nota daquela conclusão (T2.13); o `notas` da tarefa é a descrição do item. */
  nota: string | null;
}

export interface LinhaOcorrencia {
  id: string;
  tarefa_id: string;
  referencia: string;
  concluida_em: number | null;
  arquivada_em: number | null;
  apagado_em: number | null;
  nota: string | null;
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
    nota: linha.nota,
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
 * Desfazer a conclusão. Ocorrência nova (UUIDv7): apaga logicamente. Ocorrência que o app cria
 * sozinho (ID determinístico: a da data e a `unica`): limpa `concluidaEm`, para a mesma linha voltar
 * a valer com a nota que tinha. De novo: nada muda. Decide pelo ID, e não pela recorrência atual
 * da tarefa, que pode ter mudado depois da conclusão.
 */
export function desfazerOcorrencia(
  _tarefa: Tarefa,
  ocorrencia: Ocorrencia,
  agora: number,
): CamposOcorrencia | null {
  if (ocorrencia.id === idDaOcorrencia(ocorrencia.tarefaId, ocorrencia.referencia)) {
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
  return concluirNaLinha(
    id,
    tarefa.id,
    alvo,
    ocorrencias.find((o) => o.id === id),
    agora,
  );
}

/** Conclusão numa linha de ID determinístico: cria, ou reaproveita a que existe. */
function concluirNaLinha(
  id: Uuid,
  tarefaId: Uuid,
  referencia: string,
  existente: Ocorrencia | undefined,
  agora: number,
): { criar: boolean; escrita: EscritaOcorrencia } {
  if (!existente) {
    return { criar: true, escrita: { id, campos: { tarefa_id: tarefaId, referencia, concluida_em: agora } } };
  }
  // Só os campos que mudam: a linha pode ter sido arquivada ou desfeita antes. A nota fica.
  const campos: CamposOcorrencia = { concluida_em: agora };
  if (existente.arquivadaEm !== null) campos.arquivada_em = null;
  if (existente.apagadoEm !== null) campos.apagado_em = null;
  return { criar: false, escrita: { id, campos } };
}

// --- Tarefa avulsa (T2.13) --------------------------------------------------------------------

export const REFERENCIA_UNICA = "unica";

/** ID da ocorrência `unica` da tarefa avulsa. */
export function idDaOcorrenciaUnica(tarefaId: Uuid): Uuid {
  return idDaOcorrencia(tarefaId, REFERENCIA_UNICA);
}

/** O que gravar ao concluir ou desfazer uma tarefa avulsa: a marca na tarefa e a ocorrência. */
export interface EscritaAvulsa {
  tarefa: CamposTarefa | null;
  ocorrencia: { criar: boolean; escrita: EscritaOcorrencia } | null;
}

/**
 * Concluir uma tarefa avulsa: marca a tarefa (as listas leem `concluidaEm`) e conclui a ocorrência
 * `unica`, criando-a ou reaproveitando a de uma conclusão desfeita. Já concluída: nada muda.
 * `existente` é a ocorrência `unica` da tarefa, se houver.
 */
export function conclusaoAvulsa(
  tarefa: Tarefa,
  existente: Ocorrencia | undefined,
  agora: number,
): EscritaAvulsa {
  if (tarefa.apagadoEm !== null) throw new ErroDominio("Essa tarefa foi apagada.");
  if (modoDeConclusao(tarefa) !== "tarefa") throw new TypeError("essa tarefa se conclui por ocorrência");
  const id = idDaOcorrenciaUnica(tarefa.id);
  if (existente && existente.id !== id) throw new TypeError("não é a ocorrência única dessa tarefa");
  const jaConcluida =
    existente !== undefined &&
    existente.concluidaEm !== null &&
    existente.apagadoEm === null &&
    existente.arquivadaEm === null;
  return {
    tarefa: tarefa.concluidaEm === null ? { concluida_em: agora } : null,
    ocorrencia: jaConcluida ? null : concluirNaLinha(id, tarefa.id, REFERENCIA_UNICA, existente, agora),
  };
}

/** Desfazer a conclusão da avulsa: limpa a marca da tarefa e a da ocorrência; a nota fica. */
export function desfazerConclusaoAvulsa(tarefa: Tarefa, existente: Ocorrencia | undefined): EscritaAvulsa {
  if (tarefa.apagadoEm !== null) throw new ErroDominio("Essa tarefa foi apagada.");
  const campos = existente && desfazerOcorrencia(tarefa, existente, 0);
  return {
    tarefa: tarefa.concluidaEm === null ? null : { concluida_em: null },
    ocorrencia: existente && campos ? { criar: false, escrita: { id: existente.id, campos } } : null,
  };
}

// --- Nota de conclusão (T2.13) ----------------------------------------------------------------

/** Nota curta: uma frase ou duas. O histórico (H5.7) é o lugar de textos maiores, se precisar. */
export const TAMANHO_MAXIMO_NOTA = 500;

/**
 * Escrever (ou trocar, ou limpar) a nota de uma conclusão. Espaços nas pontas saem; vazio limpa.
 * `null` se nada muda. Conclusão apagada (desfeita, numa recorrente) não recebe nota.
 */
export function notaDaConclusao(ocorrencia: Ocorrencia, texto: string): CamposOcorrencia | null {
  if (ocorrencia.apagadoEm !== null) throw new ErroDominio("Essa conclusão foi desfeita.");
  const nota = texto.trim() || null;
  if (nota !== null && nota.length > TAMANHO_MAXIMO_NOTA) {
    throw new ErroDominio(`A nota pode ter até ${TAMANHO_MAXIMO_NOTA} letras.`);
  }
  return nota === ocorrencia.nota ? null : { nota };
}

/**
 * A conclusão mais recente que vale (concluída, não apagada): a do dia mais recente em que foi
 * feita, ou a `unica` da avulsa. Empate no dia: a registrada por último. `null` se nunca foi feita.
 */
export function ultimaConclusao(ocorrencias: readonly Ocorrencia[]): Ocorrencia | null {
  let ultima: Ocorrencia | null = null;
  for (const o of ocorrencias) {
    if (o.concluidaEm === null || o.apagadoEm !== null) continue;
    if (!ehDataLocal(o.referencia) && o.referencia !== REFERENCIA_UNICA) continue;
    const dia = ehDataLocal(o.referencia) ? o.referencia : "";
    const diaUltima = ultima && ehDataLocal(ultima.referencia) ? ultima.referencia : "";
    if (
      ultima === null ||
      dia > diaUltima ||
      (dia === diaUltima && o.concluidaEm > (ultima.concluidaEm ?? 0))
    ) {
      ultima = o;
    }
  }
  return ultima;
}

/**
 * A conclusão cuja nota o detalhe mostra e edita:
 * - a pedida (a que acabou de ganhar a nota), se ainda vale;
 * - na tarefa marcada como concluída, a `unica`. Não a de data mais recente: uma tarefa que já se
 *   repetiu tem conclusões antigas, com notas próprias;
 * - nas outras, a última. `null` se não há nenhuma.
 */
export function conclusaoNoDetalhe(
  tarefa: Tarefa,
  ocorrencias: readonly Ocorrencia[],
  pedidaId: Uuid | null,
): Ocorrencia | null {
  const valida = (id: Uuid) =>
    ocorrencias.find((o) => o.id === id && o.concluidaEm !== null && o.apagadoEm === null);
  const pedida = pedidaId === null ? undefined : valida(pedidaId);
  if (pedida) return pedida;
  if (tarefa.concluidaEm !== null) return valida(idDaOcorrenciaUnica(tarefa.id)) ?? null;
  return ultimaConclusao(ocorrencias);
}
