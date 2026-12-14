// Camada de operações (arquitetura §5.1, invariante 1): monta o lote de SQL de uma escrita local.
//
// Cada escrita vira, numa transação só (executada pelo comando Rust `executar_lote`):
//   - criação: um INSERT da linha com o HLC de todos os campos + um INSERT em `operacao` por campo;
//   - alteração: por campo, um UPDATE condicional (LWW pelo HLC do campo, §13 F1.3) seguido do
//     INSERT em `operacao`, que só acontece se o UPDATE mudou a linha (`changes() = 1`).
//
// Este arquivo e a fachada do app (`apps/app/src/dados/escrita.ts`) são os únicos lugares com
// SQL de escrita; `scripts/verificar-escrita.mjs` falha o `pnpm verificar` se aparecer outro.

import { TABELAS_SINCRONIZADAS, type TabelaSincronizada } from "@prancheta/dominio";
import type { HlcTexto } from "./hlc";

/** Valor que atravessa a ponte para o Rust (JSON): texto, número ou nulo. */
export type ValorSql = string | number | null;

export interface ComandoSql {
  readonly sql: string;
  readonly args: readonly ValorSql[];
}

/** Valor de um campo. Listas e objetos são gravados como JSON (tags, lembretes, recorrência…). */
export type ValorCampo = string | number | null | readonly unknown[] | { readonly [chave: string]: unknown };

export type Mudancas = Readonly<Record<string, ValorCampo>>;

export interface ContextoEscrita {
  /** HLC desta escrita; todos os campos dela recebem o mesmo. */
  readonly hlc: HlcTexto;
  readonly aparelhoId: string;
  /** Gera o ID (UUIDv7) de cada linha de `operacao`. */
  readonly novoId: () => string;
}

const NOME_CAMPO = /^[a-z][a-z0-9_]*$/;
const CAMPOS_RESERVADOS = new Set(["id", "hlc"]);

function validarEntidade(entidade: string): asserts entidade is TabelaSincronizada {
  if (!(TABELAS_SINCRONIZADAS as readonly string[]).includes(entidade)) {
    throw new TypeError(`entidade desconhecida: ${entidade}`);
  }
}

/** Nomes de campo entram no SQL; por isso só letras minúsculas, dígitos e `_`. */
function validarCampos(mudancas: Mudancas): string[] {
  const campos = Object.keys(mudancas);
  if (campos.length === 0) throw new TypeError("escrita sem campos");
  for (const campo of campos) {
    if (!NOME_CAMPO.test(campo)) throw new TypeError(`nome de campo inválido: ${campo}`);
    if (CAMPOS_RESERVADOS.has(campo)) throw new TypeError(`campo reservado: ${campo}`);
  }
  return campos;
}

/** Valor como vai para a coluna: listas e objetos viram texto JSON. */
export function valorDaColuna(valor: ValorCampo): ValorSql {
  if (valor === null || typeof valor === "string") return valor;
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) throw new RangeError(`número inválido: ${valor}`);
    return valor;
  }
  if (typeof valor === "object") return JSON.stringify(valor);
  throw new TypeError(`tipo de valor não suportado: ${typeof valor}`);
}

function insertOperacao(
  entidade: TabelaSincronizada,
  id: string,
  campo: string,
  valor: ValorCampo,
  ctx: ContextoEscrita,
  condicao = "",
): ComandoSql {
  return {
    sql:
      "INSERT INTO operacao (id, entidade, entidade_id, campo, valor, hlc, aparelho_id) " +
      `SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7${condicao}`,
    args: [ctx.novoId(), entidade, id, campo, JSON.stringify(valor), ctx.hlc, ctx.aparelhoId],
  };
}

/** Lote que cria a linha `id` em `entidade` com os campos dados. */
export function montarLoteCriacao(
  entidade: string,
  id: string,
  campos: Mudancas,
  ctx: ContextoEscrita,
): ComandoSql[] {
  validarEntidade(entidade);
  const nomes = validarCampos(campos);
  const hlcPorCampo = JSON.stringify(Object.fromEntries(nomes.map((c) => [c, ctx.hlc])));
  const colunas = ["id", ...nomes, "hlc"];
  const insertLinha: ComandoSql = {
    sql: `INSERT INTO ${entidade} (${colunas.join(", ")}) VALUES (${colunas.map((_, i) => `?${i + 1}`).join(", ")})`,
    args: [id, ...nomes.map((c) => valorDaColuna(campos[c] as ValorCampo)), hlcPorCampo],
  };
  return [insertLinha, ...nomes.map((c) => insertOperacao(entidade, id, c, campos[c] as ValorCampo, ctx))];
}

/**
 * Lote que altera campos de uma linha que já existe. Cada campo só muda se o HLC dele na linha for
 * menor que o desta escrita, e a operação só entra no log se o campo mudou. Numa escrita local o
 * HLC é sempre o maior, então nada muda apenas se a linha não existe.
 */
export function montarLoteAlteracao(
  entidade: string,
  id: string,
  mudancas: Mudancas,
  ctx: ContextoEscrita,
): ComandoSql[] {
  validarEntidade(entidade);
  return validarCampos(mudancas).flatMap((campo) => {
    const valor = mudancas[campo] as ValorCampo;
    const update: ComandoSql = {
      sql:
        `UPDATE ${entidade} SET ${campo} = ?1, hlc = json_set(hlc, '$.${campo}', ?2) ` +
        `WHERE id = ?3 AND coalesce(json_extract(hlc, '$.${campo}'), '') < ?2`,
      args: [valorDaColuna(valor), ctx.hlc, id],
    };
    // changes() é da conexão da transação: vale o UPDATE logo acima.
    return [update, insertOperacao(entidade, id, campo, valor, ctx, " WHERE changes() = 1")];
  });
}
