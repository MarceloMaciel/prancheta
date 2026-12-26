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
  maiorHlc,
  montarLoteAlteracao,
  montarLoteCriacao,
  montarLoteMerge,
  type Operacao,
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
function gravar(montar: (ctx: ContextoEscrita, outroHlc: () => HlcTexto) => ComandoSql[]): Promise<number[]> {
  const vez = fila.then(async () => {
    const { aparelhoId, relogio } = await iniciar();
    return executarLote(montar({ hlc: relogio.gerar(), aparelhoId, novoId: uuidv7 }, () => relogio.gerar()));
  });
  fila = vez.catch(() => undefined);
  return vez;
}

/**
 * Cria um item novo com os campos dados. Devolve o ID. O ID é UUIDv7, a não ser que venha um
 * determinístico (ocorrência que o app cria sozinho, T2.8).
 */
export async function criar(entidade: string, campos: Mudancas, id: string = uuidv7()): Promise<string> {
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

/** Uma escrita de `gravarJuntas`: criar (com o ID dado) ou alterar um item. */
export interface Escrita {
  tipo: "criar" | "alterar";
  entidade: string;
  id: string;
  campos: Mudancas;
}

/**
 * Grava várias escritas numa transação só (concluir a avulsa marca a tarefa e a ocorrência, T2.13):
 * se uma falhar no banco, nenhuma entra. Cada uma ganha o seu HLC, na ordem da lista.
 *
 * "Não encontrado" só se sabe pelas linhas afetadas, depois do commit: as outras já entraram. Quem
 * chama lê os itens antes, e linha nunca é apagada de verdade, então é um erro de programação.
 */
export async function gravarJuntas(escritas: readonly Escrita[]): Promise<void> {
  if (escritas.length === 0) return;
  const tamanhos: number[] = [];
  const linhas = await gravar((ctx, outroHlc) =>
    escritas.flatMap((e, i) => {
      const daVez = i === 0 ? ctx : { ...ctx, hlc: outroHlc() };
      const lote =
        e.tipo === "criar"
          ? montarLoteCriacao(e.entidade, e.id, e.campos, daVez)
          : montarLoteAlteracao(e.entidade, e.id, e.campos, daVez);
      tamanhos.push(lote.length);
      return lote;
    }),
  );
  // Mesma conferência de `escrever`, por alteração: 0 linhas nos UPDATEs = item não existe.
  let inicio = 0;
  escritas.forEach((e, i) => {
    const daVez = linhas.slice(inicio, inicio + (tamanhos[i] ?? 0));
    inicio += tamanhos[i] ?? 0;
    if (e.tipo === "alterar" && daVez.every((n, j) => j % 2 === 1 || n === 0)) {
      throw new Error(`${e.entidade} ${e.id} não encontrado`);
    }
  });
}

/**
 * Aplica operações recebidas de outros aparelhos (Y3.1). Entra na mesma fila das escritas locais,
 * para nada mudar entre a leitura do merge e a gravação. O relógio avança só depois de gravar.
 */
export function aplicarOperacoes(recebidas: readonly Operacao[]): Promise<void> {
  const vez = fila.then(async () => {
    const { relogio } = await iniciar();
    const db = await abrirBanco();
    const lote = await montarLoteMerge(recebidas, (sql, args) => db.select(sql, [...args]));
    const maior = maiorHlc(recebidas.map((op) => op.hlc));
    if (!maior) return;
    await executarLote(lote);
    relogio.receber(maior);
  });
  fila = vez.catch(() => undefined);
  return vez;
}

/**
 * Grava uma preferência deste aparelho (filtro de área, …). Fica fora da sync: sem HLC e sem
 * operação, como o `aparelhoId` (migração 0002).
 */
export async function gravarPreferenciaLocal(chave: string, valor: string): Promise<void> {
  await iniciar();
  await executarLote([
    {
      sql:
        `INSERT INTO ${TABELA_PREFERENCIA_LOCAL} (chave, valor) VALUES (?1, ?2) ` +
        "ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor",
      args: [chave, valor],
    },
  ]);
}

export interface InfoAparelho {
  aparelhoId: string;
  ultimoHlc: HlcTexto | undefined;
}

export async function infoDoAparelho(): Promise<InfoAparelho> {
  const { aparelhoId, relogio } = await iniciar();
  return { aparelhoId, ultimoHlc: relogio.ultimo };
}
