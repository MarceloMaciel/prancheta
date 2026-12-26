// Camada de dados do app contra um SQLite de verdade (o do Node), com o esquema das migrações.
// Só a ponte do Tauri é trocada: o plugin SQL (leitura) e o comando `executar_lote` (escrita).

import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { AREA_PESSOAL_ID, ESPACO_PADRAO_ID, idDaOcorrenciaUnica, uuidv7 } from "@prancheta/dominio";
import type { ComandoSql } from "@prancheta/sync";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { criarUmaPorVez } from "./uma-por-vez";

const PASTA_SQL = new URL("../../../../packages/dominio/sql/", import.meta.url);
const MIGRACOES = readdirSync(PASTA_SQL)
  .filter((nome) => nome.endsWith(".sql"))
  .sort()
  .map((nome) => readFileSync(new URL(nome, PASTA_SQL), "utf8"));

let db: DatabaseSync;

vi.mock("@tauri-apps/plugin-sql", () => ({
  default: {
    load: async () => ({
      select: async (sql: string, args: SQLInputValue[] = []) => db.prepare(sql).all(...args),
    }),
  },
}));

vi.mock("@tauri-apps/api/core", () => ({
  /** Como o Rust: tudo numa transação; devolve as linhas afetadas por comando. */
  invoke: async (comando: string, { lote }: { lote: ComandoSql[] }) => {
    if (comando !== "executar_lote") throw new Error(`comando inesperado: ${comando}`);
    db.exec("BEGIN");
    try {
      const linhas = lote.map((c) => Number(db.prepare(c.sql).run(...c.args).changes));
      db.exec("COMMIT");
      return linhas;
    } catch (erro) {
      db.exec("ROLLBACK");
      throw erro;
    }
  },
}));

let escrita: typeof import("./escrita");
let leitura: typeof import("./leitura");
let tarefas: typeof import("./tarefas");

beforeEach(async () => {
  db = new DatabaseSync(":memory:");
  for (const sql of MIGRACOES) db.exec(sql);
  // A conexão e o relógio ficam guardados nos módulos: banco novo, módulos novos.
  vi.resetModules();
  escrita = await import("./escrita");
  leitura = await import("./leitura");
  tarefas = await import("./tarefas");
});

const camposTarefa = (titulo: string) => ({
  espaco_id: ESPACO_PADRAO_ID,
  area_id: AREA_PESSOAL_ID,
  titulo,
  ordem: "a0",
});
const novaTarefa = (titulo: string) => escrita.criar("tarefa", camposTarefa(titulo));
const operacoes = () =>
  db.prepare("SELECT entidade_id, campo, hlc FROM operacao ORDER BY hlc, campo").all() as {
    entidade_id: string;
    campo: string;
    hlc: string;
  }[];

describe("gravarJuntas", () => {
  it("grava alterações e criações misturadas, cada escrita com o seu HLC, na ordem", async () => {
    const a = await novaTarefa("Dentista");
    const b = await novaTarefa("Louça");
    const antes = operacoes().length;
    const ocorrenciaId = uuidv7();

    // Tamanhos de lote diferentes (4, 3 e 2 comandos): a conferência tem que dividir certo.
    await escrita.gravarJuntas([
      { tipo: "alterar", entidade: "tarefa", id: a, campos: { titulo: "Dentista!", concluida_em: 10 } },
      { tipo: "criar", entidade: "ocorrencia", id: ocorrenciaId, campos: { tarefa_id: a, referencia: "x" } },
      { tipo: "alterar", entidade: "tarefa", id: b, campos: { quando: "hoje" } },
    ]);

    expect(await leitura.lerTarefa(a)).toMatchObject({ titulo: "Dentista!", concluidaEm: 10 });
    expect(await leitura.lerOcorrencia(ocorrenciaId)).toMatchObject({ tarefaId: a, referencia: "x" });
    expect(await leitura.lerTarefa(b)).toMatchObject({ quando: "hoje" });

    const novas = operacoes().slice(antes);
    expect(novas.map((o) => [o.entidade_id, o.campo])).toEqual([
      [a, "concluida_em"],
      [a, "titulo"],
      [ocorrenciaId, "referencia"],
      [ocorrenciaId, "tarefa_id"],
      [b, "quando"],
    ]);
    expect(new Set(novas.map((o) => o.hlc)).size).toBe(3);
  });

  it("se uma escrita falha no banco, nenhuma entra", async () => {
    const a = await novaTarefa("Dentista");
    const antes = operacoes();
    await expect(
      escrita.gravarJuntas([
        { tipo: "alterar", entidade: "tarefa", id: a, campos: { concluida_em: 10 } },
        { tipo: "criar", entidade: "tarefa", id: a, campos: camposTarefa("ID repetido") },
      ]),
    ).rejects.toThrow(/UNIQUE/);
    expect((await leitura.lerTarefa(a))?.concluidaEm).toBeNull();
    expect(operacoes()).toEqual(antes);
  });

  it.each([0, 1, 2])("acusa o item que não existe, na posição %i da lista", async (posicao) => {
    const a = await novaTarefa("Dentista");
    const escritas: import("./escrita").Escrita[] = [
      { tipo: "alterar", entidade: "tarefa", id: a, campos: { titulo: "Outro", quando: "hoje" } },
      { tipo: "criar", entidade: "ocorrencia", id: uuidv7(), campos: { tarefa_id: a, referencia: "x" } },
    ];
    escritas.splice(posicao, 0, {
      tipo: "alterar",
      entidade: "tarefa",
      id: "nao-existe",
      campos: { titulo: "x", quando: "hoje" },
    });
    await expect(escrita.gravarJuntas(escritas)).rejects.toThrow("tarefa nao-existe não encontrado");
  });

  it("lista vazia não grava nada", async () => {
    await escrita.gravarJuntas([]);
    expect(operacoes()).toEqual([]);
  });
});

describe("listarOcorrenciasDasTelas", () => {
  const DIA = 24 * 60 * 60 * 1000;

  it("a avulsa concluída sai da leitura depois de 7 dias; a recorrente fica", async () => {
    const avulsa = await novaTarefa("Dentista");
    const recorrente = await novaTarefa("Escova");
    await tarefas.editarTarefa(recorrente, {
      recorrencia: { tipo: "apos_conclusao", intervalo: 3, unidade: "mes" },
    });
    await tarefas.concluirTarefa(avulsa);
    await tarefas.concluirTarefa(recorrente);

    const logo = await leitura.listarOcorrenciasDasTelas(Date.now());
    expect([...logo.keys()].sort()).toEqual([avulsa, recorrente].sort());

    const depois = await leitura.listarOcorrenciasDasTelas(Date.now() + 8 * DIA);
    expect([...depois.keys()]).toEqual([recorrente]);
  });

  it("a avulsa reaberta mantém a nota na leitura, para mostrar ao concluir de novo", async () => {
    const id = await novaTarefa("Dentista");
    const ocorrenciaId = await tarefas.concluirTarefa(id);
    expect(ocorrenciaId).toBe(idDaOcorrenciaUnica(id));
    await tarefas.escreverNotaDaConclusao(ocorrenciaId as string, "voltar em 4 meses");
    await tarefas.desfazerConclusao(id, ocorrenciaId);

    const lidas = await leitura.listarOcorrenciasDasTelas(Date.now() + 30 * DIA);
    expect(lidas.get(id)).toMatchObject([{ concluidaEm: null, nota: "voltar em 4 meses" }]);
  });

  it("tarefa apagada fica de fora", async () => {
    const id = await novaTarefa("Dentista");
    await tarefas.concluirTarefa(id);
    await tarefas.apagarTarefa(id);
    expect((await leitura.listarOcorrenciasDasTelas(Date.now())).size).toBe(0);
  });
});

describe("tags (T2.10)", () => {
  it("põe e tira, com a grafia que outra tarefa já usa", async () => {
    const a = await novaTarefa("Dentista");
    const b = await novaTarefa("Exame");
    await tarefas.porTag(a, "#Médico");
    await tarefas.porTag(b, "medico");
    await tarefas.porTag(b, "casa");
    expect((await leitura.lerTarefa(b))?.tags).toEqual(["Médico", "casa"]);

    await tarefas.tirarTag(b, "Médico");
    expect((await leitura.lerTarefa(b))?.tags).toEqual(["casa"]);
    expect((await leitura.lerTarefa(a))?.tags).toEqual(["Médico"]);
  });

  it("pôr uma e tirar outra ao mesmo tempo: valem as duas mudanças", async () => {
    const id = await novaTarefa("Dentista");
    await tarefas.porTag(id, "casa");
    await tarefas.porTag(id, "mercado");
    await Promise.all([tarefas.porTag(id, "saúde"), tarefas.tirarTag(id, "casa")]);
    expect((await leitura.lerTarefa(id))?.tags).toEqual(["mercado", "saúde"]);
  });

  it("uma tag recusada não trava as seguintes", async () => {
    const id = await novaTarefa("Dentista");
    await expect(tarefas.porTag(id, "#")).rejects.toThrow("A tag precisa de um nome.");
    await tarefas.porTag(id, "casa");
    expect((await leitura.lerTarefa(id))?.tags).toEqual(["casa"]);
  });

  it("repetir a tag não gera operação", async () => {
    const id = await novaTarefa("Dentista");
    await tarefas.porTag(id, "casa");
    const antes = operacoes();
    await tarefas.porTag(id, "#Casa");
    expect(operacoes()).toEqual(antes);
  });

  it("as partes de uma tarefa quebrada herdam as tags", async () => {
    const id = await novaTarefa("Arrumar a casa");
    await tarefas.porTag(id, "casa");
    expect(await tarefas.quebrarTarefa(id, "Sala\nCozinha")).toBe(2);
    const partes = await leitura.listarTarefas();
    expect(partes.map((t) => [t.titulo, t.tags])).toEqual([
      ["Sala", ["casa"]],
      ["Cozinha", ["casa"]],
    ]);
  });
});

describe("toque duplo em concluir (T2.13)", () => {
  it("o segundo toque, antes de o primeiro terminar, não faz nada", async () => {
    const id = await novaTarefa("Dentista");
    const umaPorVez = criarUmaPorVez();
    const concluir = () => umaPorVez(id, () => tarefas.concluirTarefa(id));
    expect(await Promise.all([concluir(), concluir()])).toEqual([idDaOcorrenciaUnica(id), undefined]);
    expect(await leitura.listarOcorrencias(id)).toHaveLength(1);
  });

  it("concluir de novo a já concluída não grava nada e devolve a mesma ocorrência", async () => {
    const id = await novaTarefa("Dentista");
    const primeira = await tarefas.concluirTarefa(id);
    const antes = operacoes();
    expect(await tarefas.concluirTarefa(id)).toBe(primeira);
    expect(operacoes()).toEqual(antes);
  });

  it("uma por vez: libera a chave se a ação falhar, e não segura as outras", async () => {
    const umaPorVez = criarUmaPorVez();
    await expect(umaPorVez("a", () => Promise.reject(new Error("falhou")))).rejects.toThrow("falhou");
    const ok = (v: number) => async () => v;
    expect(await Promise.all([umaPorVez("a", ok(1)), umaPorVez("b", ok(2))])).toEqual([1, 2]);
  });
});

describe("aplicarOperacoes", () => {
  const FUTURO = Date.now() + 60_000; // o outro aparelho está um minuto adiantado
  const HLC_REMOTO = `${String(FUTURO).padStart(15, "0")}:00000:outro`;
  const remota = (id: string, campo: string, valor: unknown) => ({
    id: uuidv7(),
    entidade: "tarefa",
    entidade_id: id,
    campo,
    valor: JSON.stringify(valor),
    hlc: HLC_REMOTO,
    aparelho_id: "outro",
  });

  it("cria o item recebido, e a próxima escrita local vence a remota", async () => {
    const id = uuidv7();
    await escrita.aplicarOperacoes(
      Object.entries(camposTarefa("Do celular")).map(([c, v]) => remota(id, c, v)),
    );
    expect(await leitura.lerTarefa(id)).toMatchObject({ titulo: "Do celular" });

    await escrita.escrever("tarefa", id, { titulo: "Do PC" });
    expect((await leitura.lerTarefa(id))?.titulo).toBe("Do PC");
    expect((operacoes().at(-1)?.hlc ?? "") > HLC_REMOTO).toBe(true);
  });

  it("entra na fila das escritas locais e não trava a fila se falhar", async () => {
    const id = uuidv7();
    const criada = escrita.criar("tarefa", camposTarefa("Local"), id);
    const aplicada = escrita.aplicarOperacoes([remota(id, "titulo", "Do celular")]);
    await Promise.all([criada, aplicada]);
    expect((await leitura.lerTarefa(id))?.titulo).toBe("Do celular");

    await expect(escrita.aplicarOperacoes([remota(id, "hlc", "x")])).rejects.toThrow(/reservado/);
    await escrita.escrever("tarefa", id, { titulo: "Depois" });
    expect((await leitura.lerTarefa(id))?.titulo).toBe("Depois");
  });
});
