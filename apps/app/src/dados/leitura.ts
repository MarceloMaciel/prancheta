// Leituras do banco. Só SELECT: escrita fica em `escrita.ts` (invariante 1).

import { PREFERENCIA_APARELHO_ID, TABELA_PREFERENCIA_LOCAL } from "@prancheta/dominio";
import type { HlcTexto } from "@prancheta/sync";
import { abrirBanco } from "./banco";

export async function lerAparelhoId(): Promise<string | undefined> {
  const db = await abrirBanco();
  const [linha] = await db.select<{ valor: string }[]>(
    `SELECT valor FROM ${TABELA_PREFERENCIA_LOCAL} WHERE chave = ?1`,
    [PREFERENCIA_APARELHO_ID],
  );
  return linha?.valor;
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

export interface TarefaResumo {
  id: string;
  titulo: string;
  area_id: string;
  ordem: string;
}

export async function listarTarefas(): Promise<TarefaResumo[]> {
  const db = await abrirBanco();
  return db.select<TarefaResumo[]>(
    "SELECT id, titulo, area_id, ordem FROM tarefa WHERE apagado_em IS NULL ORDER BY ordem",
  );
}
