// Fachada da camada de operações (invariante 1). Único ponto do app que escreve no banco:
// gera o HLC, monta o lote em `@prancheta/sync` e manda para o comando Rust `executar_lote`,
// que grava a linha e as operações numa transação só.
// `scripts/verificar-escrita.mjs` falha o `pnpm verificar` se houver SQL de escrita em outro lugar.

import { PREFERENCIA_APARELHO_ID, TABELA_PREFERENCIA_LOCAL, uuidv7 } from "@prancheta/dominio";
import {
  type ComandoSql,
  type ContextoEscrita,
  criarRelogio,
  type HlcTexto,
  type Mudancas,
  montarLoteAlteracao,
  montarLoteCriacao,
  type Relogio,
} from "@prancheta/sync";
import { invoke } from "@tauri-apps/api/core";
import { abrirBanco } from "./banco";
import { lerAparelhoId, lerUltimoHlc } from "./leitura";

function executarLote(lote: readonly ComandoSql[]): Promise<number[]> {
  return invoke<number[]>("executar_lote", { lote });
}

interface Camada {
  aparelhoId: string;
  relogio: Relogio;
}

let pronta: Promise<Camada> | undefined;

/** Abre o banco, garante o `aparelhoId` e retoma o relógio do último HLC gravado. */
function iniciar(): Promise<Camada> {
  pronta ??= (async () => {
    await abrirBanco();
    // Gerado no primeiro uso. ON CONFLICT: se duas chamadas correrem, vale o primeiro ID gravado.
    await executarLote([
      {
        sql: `INSERT INTO ${TABELA_PREFERENCIA_LOCAL} (chave, valor) VALUES (?1, ?2) ON CONFLICT (chave) DO NOTHING`,
        args: [PREFERENCIA_APARELHO_ID, uuidv7()],
      },
    ]);
    const aparelhoId = await lerAparelhoId();
    if (!aparelhoId) throw new Error("não foi possível gravar o ID do aparelho");
    const relogio = criarRelogio({ aparelhoId, ultimo: await lerUltimoHlc() });
    return { aparelhoId, relogio };
  })().catch((erro: unknown) => {
    pronta = undefined;
    throw erro;
  });
  return pronta;
}

/** Fim da fila de escritas; cada escrita espera a anterior terminar (com sucesso ou não). */
let fila: Promise<unknown> = Promise.resolve();

/**
 * Gera o HLC e grava uma escrita por vez. Sem a fila, dois `invoke` concorrentes podem gravar fora
 * da ordem do HLC: o lote de HLC menor perde o LWW para o maior e afeta 0 linhas, o que pareceria
 * "item não encontrado". Com a fila, a ordem do log é a ordem do HLC.
 */
function gravar(montar: (ctx: ContextoEscrita) => ComandoSql[]): Promise<number[]> {
  const vez = fila.then(async () => {
    const { aparelhoId, relogio } = await iniciar();
    return executarLote(montar({ hlc: relogio.gerar(), aparelhoId, novoId: uuidv7 }));
  });
  fila = vez.catch(() => undefined);
  return vez;
}

/** Cria um item novo (ID UUIDv7) com os campos dados. Devolve o ID. */
export async function criar(entidade: string, campos: Mudancas): Promise<string> {
  const id = uuidv7();
  await gravar((ctx) => montarLoteCriacao(entidade, id, campos, ctx));
  return id;
}

/** Altera campos de um item que já existe. */
export async function escrever(entidade: string, id: string, mudancas: Mudancas): Promise<void> {
  const linhas = await gravar((ctx) => montarLoteAlteracao(entidade, id, mudancas, ctx));
  // Os UPDATEs são os comandos pares. Com a fila, a escrita local tem o maior HLC: 0 linhas = item não existe.
  if (linhas.every((n, i) => i % 2 === 1 || n === 0)) {
    throw new Error(`${entidade} ${id} não encontrado`);
  }
}

/** Apagar é lógico (invariante 2). */
export function apagar(entidade: string, id: string): Promise<void> {
  return escrever(entidade, id, { apagado_em: Date.now() });
}

export interface InfoAparelho {
  aparelhoId: string;
  ultimoHlc: HlcTexto | undefined;
}

export async function infoDoAparelho(): Promise<InfoAparelho> {
  const { aparelhoId, relogio } = await iniciar();
  return { aparelhoId, ultimoHlc: relogio.ultimo };
}
