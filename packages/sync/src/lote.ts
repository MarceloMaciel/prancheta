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
import { type HlcTexto, lerHlc } from "./hlc";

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

/** INSERT da linha com o HLC de cada campo. Os nomes dos campos já têm que estar validados. */
function insertLinha(
  entidade: TabelaSincronizada,
  id: string,
  campos: Mudancas,
  hlcPorCampo: Readonly<Record<string, HlcTexto>>,
): ComandoSql {
  const nomes = Object.keys(campos);
  const colunas = ["id", ...nomes, "hlc"];
  return {
    sql: `INSERT INTO ${entidade} (${colunas.join(", ")}) VALUES (${colunas.map((_, i) => `?${i + 1}`).join(", ")})`,
    args: [id, ...nomes.map((c) => valorDaColuna(campos[c] as ValorCampo)), JSON.stringify(hlcPorCampo)],
  };
}

/** UPDATE de um campo, só se o HLC dele na linha for menor que o dado (LWW). */
function updateCampo(
  entidade: TabelaSincronizada,
  id: string,
  campo: string,
  valor: ValorCampo,
  hlc: HlcTexto,
): ComandoSql {
  return {
    sql:
      `UPDATE ${entidade} SET ${campo} = ?1, hlc = json_set(hlc, '$.${campo}', ?2) ` +
      `WHERE id = ?3 AND coalesce(json_extract(hlc, '$.${campo}'), '') < ?2`,
    args: [valorDaColuna(valor), hlc, id],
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
  const hlcPorCampo = Object.fromEntries(nomes.map((c) => [c, ctx.hlc]));
  return [
    insertLinha(entidade, id, campos, hlcPorCampo),
    ...nomes.map((c) => insertOperacao(entidade, id, c, campos[c] as ValorCampo, ctx)),
  ];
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
    // changes() é da conexão da transação: vale o UPDATE logo acima.
    return [
      updateCampo(entidade, id, campo, valor, ctx.hlc),
      insertOperacao(entidade, id, campo, valor, ctx, " WHERE changes() = 1"),
    ];
  });
}

/** Uma linha do log (tabela `operacao`), local ou recebida de outro aparelho. */
export interface Operacao {
  readonly id: string;
  readonly entidade: string;
  readonly entidade_id: string;
  readonly campo: string;
  /** JSON do valor. */
  readonly valor: string;
  readonly hlc: HlcTexto;
  readonly aparelho_id: string;
}

/** Guarda no log uma operação recebida. Receber de novo a mesma não muda nada. */
export function montarOperacaoRecebida(op: Operacao): ComandoSql {
  return {
    sql:
      "INSERT INTO operacao (id, entidade, entidade_id, campo, valor, hlc, aparelho_id) " +
      "VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ON CONFLICT (id) DO NOTHING",
    args: [op.id, op.entidade, op.entidade_id, op.campo, op.valor, op.hlc, op.aparelho_id],
  };
}

/** Cria a linha a partir da operação vencedora de cada campo. Não gera operação: elas já existem. */
export function montarLinhaRecebida(
  entidade: string,
  id: string,
  vencedoras: readonly Operacao[],
): ComandoSql {
  validarEntidade(entidade);
  const campos = Object.fromEntries(vencedoras.map((op) => [op.campo, JSON.parse(op.valor) as ValorCampo]));
  validarCampos(campos);
  return insertLinha(entidade, id, campos, Object.fromEntries(vencedoras.map((op) => [op.campo, op.hlc])));
}

/** Aplica a operação vencedora de um campo numa linha que já existe. Não gera operação. */
export function montarCampoRecebido(op: Operacao): ComandoSql {
  validarEntidade(op.entidade);
  const valor = JSON.parse(op.valor) as ValorCampo;
  validarCampos({ [op.campo]: valor });
  return updateCampo(op.entidade, op.entidade_id, op.campo, valor, op.hlc);
}

/** Recusa operação malformada. As mensagens nunca incluem o valor (invariante 4). */
export function validarOperacao(op: Operacao): void {
  if (!op.id || !op.entidade || !op.entidade_id) throw new TypeError("operação sem id ou sem item");
  validarCampos({ [op.campo]: null });
  if (lerHlc(op.hlc).aparelhoId !== op.aparelho_id) {
    throw new TypeError(`operação ${op.id}: o HLC é de outro aparelho`);
  }
  try {
    valorDaColuna(JSON.parse(op.valor) as ValorCampo);
  } catch {
    throw new TypeError(`operação ${op.id}: valor inválido`);
  }
}
