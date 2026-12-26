// Merge das operações de outros aparelhos (arquitetura §5.2): last-writer-wins por campo com HLC.
//
// O log local (`operacao`) guarda TODA operação recebida, inclusive a que perde e a de um item que
// ainda não chegou. A linha é sempre o resultado do log do item: o maior HLC de cada campo. Por isso
// a ordem de chegada não importa, e receber a mesma operação duas vezes não muda nada.
//
// - Item desconhecido: a linha só nasce quando o log tem todos os campos obrigatórios. Até lá, as
//   operações esperam no log (o aparelho C lê o log de B, que renomeou, antes do de A, que criou).
// - Campo ou entidade que esta versão do app não conhece: fica no log, sem ser aplicado.
//
// O SQL de escrita fica em `lote.ts`; aqui só há leitura e a escolha das vencedoras.

import { TABELAS_SINCRONIZADAS } from "@prancheta/dominio";
import {
  type ComandoSql,
  montarCampoRecebido,
  montarLinhaRecebida,
  montarOperacaoRecebida,
  type Operacao,
  type ValorSql,
  validarOperacao,
} from "./lote";

/** Consulta de leitura no banco local. */
export type Ler = <T>(sql: string, args: readonly ValorSql[]) => Promise<T[]>;

interface Coluna {
  readonly name: string;
  readonly obrigatoria: number;
}

/** Operação de maior HLC de cada campo. */
function vencedorasPorCampo(ops: Iterable<Operacao>): Map<string, Operacao> {
  const vencedoras = new Map<string, Operacao>();
  for (const op of ops) {
    const atual = vencedoras.get(op.campo);
    if (!atual || op.hlc > atual.hlc) vencedoras.set(op.campo, op);
  }
  return vencedoras;
}

/**
 * Lote que guarda as operações recebidas no log e atualiza as linhas. Tem que ser executado numa
 * transação só, sem outra escrita entre esta leitura e a gravação. Uma operação malformada recusa
 * o lote inteiro.
 */
export async function montarLoteMerge(recebidas: readonly Operacao[], ler: Ler): Promise<ComandoSql[]> {
  recebidas.forEach(validarOperacao);
  const lote = recebidas.map(montarOperacaoRecebida);

  for (const entidade of TABELAS_SINCRONIZADAS) {
    const daEntidade = recebidas.filter((op) => op.entidade === entidade);
    if (daEntidade.length === 0) continue;

    const ids = JSON.stringify([...new Set(daEntidade.map((op) => op.entidade_id))]);
    const colunas = await ler<Coluna>(
      `SELECT name, "notnull" = 1 AND dflt_value IS NULL AS obrigatoria
         FROM pragma_table_info(?1) WHERE name NOT IN ('id', 'hlc')`,
      [entidade],
    );
    const conhecidas = await ler<Operacao>(
      `SELECT id, entidade, entidade_id, campo, valor, hlc, aparelho_id FROM operacao
        WHERE entidade = ?1 AND entidade_id IN (SELECT value FROM json_each(?2))`,
      [entidade, ids],
    );
    const linhas = await ler<{ id: string; hlc: string }>(
      `SELECT id, hlc FROM ${entidade} WHERE id IN (SELECT value FROM json_each(?1))`,
      [ids],
    );

    const nomes = new Set(colunas.map((c) => c.name));
    const obrigatorias = colunas.filter((c) => c.obrigatoria).map((c) => c.name);
    const hlcDaLinha = new Map(linhas.map((l) => [l.id, JSON.parse(l.hlc) as Record<string, string>]));

    // O log inteiro do item, e não só o que chegou agora: é o que aplica as que estavam esperando.
    const porItem = new Map<string, Operacao[]>();
    for (const op of [...conhecidas, ...daEntidade]) {
      if (!nomes.has(op.campo)) continue;
      const doItem = porItem.get(op.entidade_id);
      if (doItem) doItem.push(op);
      else porItem.set(op.entidade_id, [op]);
    }

    for (const [id, ops] of porItem) {
      const vencedoras = vencedorasPorCampo(ops);
      const hlcAtual = hlcDaLinha.get(id);
      if (hlcAtual) {
        for (const op of vencedoras.values()) {
          if (op.hlc > (hlcAtual[op.campo] ?? "")) lote.push(montarCampoRecebido(op));
        }
      } else if (obrigatorias.every((campo) => vencedoras.has(campo))) {
        lote.push(montarLinhaRecebida(entidade, id, [...vencedoras.values()]));
      }
    }
  }
  return lote;
}
