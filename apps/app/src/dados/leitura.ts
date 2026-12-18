// Leituras do banco. Só SELECT: escrita fica em `escrita.ts` (invariante 1).

import {
  type Area,
  areaDaLinha,
  CONFIGURACAO_ID,
  type LinhaArea,
  type LinhaOcorrencia,
  type LinhaTarefa,
  type Ocorrencia,
  ocorrenciaDaLinha,
  PREFERENCIA_APARELHO_ID,
  TABELA_PREFERENCIA_LOCAL,
  type Tarefa,
  tarefaDaLinha,
} from "@prancheta/dominio";
import type { HlcTexto } from "@prancheta/sync";
import { abrirBanco } from "./banco";

/** Preferência deste aparelho (fora da sync). */
export async function lerPreferenciaLocal(chave: string): Promise<string | undefined> {
  const db = await abrirBanco();
  const [linha] = await db.select<{ valor: string }[]>(
    `SELECT valor FROM ${TABELA_PREFERENCIA_LOCAL} WHERE chave = ?1`,
    [chave],
  );
  return linha?.valor;
}

export function lerAparelhoId(): Promise<string | undefined> {
  return lerPreferenciaLocal(PREFERENCIA_APARELHO_ID);
}

/**
 * Último HLC emitido ou recebido por este aparelho: o maior do log, que é gravado na mesma
 * transação da escrita. Assim o relógio nunca volta depois de reiniciar o app.
 */
export async function lerUltimoHlc(): Promise<HlcTexto | undefined> {
  const db = await abrirBanco();
  const [linha] = await db.select<{ hlc: HlcTexto | null }[]>("SELECT max(hlc) AS hlc FROM operacao");
  return linha?.hlc ?? undefined;
}

/** Área onde nascem os itens novos (§3.5), igual em todos os aparelhos. */
export async function lerAreaPadrao(): Promise<string> {
  const db = await abrirBanco();
  const [linha] = await db.select<{ area_padrao_id: string }[]>(
    "SELECT area_padrao_id FROM configuracao WHERE id = ?1",
    [CONFIGURACAO_ID],
  );
  if (!linha) throw new Error("configuração não encontrada");
  return linha.area_padrao_id;
}

/** Todas as áreas, arquivadas incluídas, na ordem. */
export async function listarAreas(): Promise<Area[]> {
  const db = await abrirBanco();
  const linhas = await db.select<LinhaArea[]>(
    "SELECT id, nome, cor, icone, apelidos, ordem, arquivada_em FROM area ORDER BY ordem, id",
  );
  return linhas.map(areaDaLinha);
}

const COLUNAS_TAREFA =
  "id, espaco_id, area_id, titulo, notas, quando, prazo, horario_agendado, recorrencia, lembretes, " +
  "tags, concluida_em, adiamentos, adiada_ate, ordem, apagado_em";

/** A tarefa, mesmo apagada; `undefined` se não existe. */
export async function lerTarefa(id: string): Promise<Tarefa | undefined> {
  const db = await abrirBanco();
  const [linha] = await db.select<LinhaTarefa[]>(`SELECT ${COLUNAS_TAREFA} FROM tarefa WHERE id = ?1`, [id]);
  return linha && tarefaDaLinha(linha);
}

/** Tarefas não apagadas, na ordem da lista (empate pelo ID, que é UUIDv7). */
export async function listarTarefas(): Promise<Tarefa[]> {
  const db = await abrirBanco();
  const linhas = await db.select<LinhaTarefa[]>(
    `SELECT ${COLUNAS_TAREFA} FROM tarefa WHERE apagado_em IS NULL ORDER BY ordem, id`,
  );
  return linhas.map(tarefaDaLinha);
}

/** Maior chave de ordem entre as tarefas (apagadas incluídas), para pôr uma nova no fim. */
export async function ultimaOrdemDeTarefa(): Promise<string | null> {
  const db = await abrirBanco();
  const [linha] = await db.select<{ ordem: string | null }[]>("SELECT max(ordem) AS ordem FROM tarefa");
  return linha?.ordem ?? null;
}

const COLUNAS_OCORRENCIA = "id, tarefa_id, referencia, concluida_em, arquivada_em, apagado_em, nota";

/** A ocorrência, mesmo apagada; `undefined` se não existe. */
export async function lerOcorrencia(id: string): Promise<Ocorrencia | undefined> {
  const db = await abrirBanco();
  const [linha] = await db.select<LinhaOcorrencia[]>(
    `SELECT ${COLUNAS_OCORRENCIA} FROM ocorrencia WHERE id = ?1`,
    [id],
  );
  return linha && ocorrenciaDaLinha(linha);
}

/** Ocorrências não apagadas de uma tarefa, da mais recente para a mais antiga. */
export async function listarOcorrencias(tarefaId: string): Promise<Ocorrencia[]> {
  const db = await abrirBanco();
  const linhas = await db.select<LinhaOcorrencia[]>(
    `SELECT ${COLUNAS_OCORRENCIA} FROM ocorrencia WHERE tarefa_id = ?1 AND apagado_em IS NULL ` +
      "ORDER BY referencia DESC, id DESC",
    [tarefaId],
  );
  return linhas.map(ocorrenciaDaLinha);
}

/**
 * Todas as ocorrências (apagadas e arquivadas incluídas) das tarefas não apagadas, agrupadas por
 * tarefa: só as de data fixa (o que `garantirOcorrenciaAtual` precisa para saber o que já existe)
 * ou as de todas as tarefas, avulsas incluídas (próxima data e progresso, T2.5–T2.7; nota da
 * conclusão, T2.13).
 */
export async function listarOcorrenciasDeRecorrentes(
  tipos: "data_fixa" | "todos",
): Promise<Map<string, Ocorrencia[]>> {
  const db = await abrirBanco();
  const filtro = tipos === "data_fixa" ? "json_extract(t.recorrencia, '$.tipo') = 'data_fixa'" : "1 = 1";
  const linhas = await db.select<LinhaOcorrencia[]>(
    "SELECT o.id, o.tarefa_id, o.referencia, o.concluida_em, o.arquivada_em, o.apagado_em, o.nota FROM ocorrencia o " +
      `JOIN tarefa t ON t.id = o.tarefa_id WHERE t.apagado_em IS NULL AND ${filtro}`,
  );
  const porTarefa = new Map<string, Ocorrencia[]>();
  for (const linha of linhas) {
    const o = ocorrenciaDaLinha(linha);
    porTarefa.set(o.tarefaId, [...(porTarefa.get(o.tarefaId) ?? []), o]);
  }
  return porTarefa;
}

/** Todas as ocorrências de uma tarefa, em qualquer estado. */
export async function listarTodasOcorrencias(tarefaId: string): Promise<Ocorrencia[]> {
  const db = await abrirBanco();
  const linhas = await db.select<LinhaOcorrencia[]>(
    `SELECT ${COLUNAS_OCORRENCIA} FROM ocorrencia WHERE tarefa_id = ?1`,
    [tarefaId],
  );
  return linhas.map(ocorrenciaDaLinha);
}
