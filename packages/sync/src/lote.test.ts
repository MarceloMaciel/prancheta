/// <reference types="node" />
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { AREA_PESSOAL_ID, criarGeradorUuidV7, ESPACO_PADRAO_ID, ehUuidV7 } from "@prancheta/dominio";
import { beforeEach, describe, expect, it } from "vitest";
import { criarRelogio, type Relogio } from "./hlc";
import { type ComandoSql, type ContextoEscrita, montarLoteAlteracao, montarLoteCriacao } from "./lote";

const SQL_V1 = readFileSync(new URL("../../dominio/sql/0001_esquema_v1.sql", import.meta.url), "utf8");
const TAREFA_ID = "0193a1b2-0000-7000-8000-0000000000aa";

let db: DatabaseSync;
let relogio: Relogio;
const novoId = criarGeradorUuidV7();

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec(SQL_V1);
  let agora = 1_765_584_000_000;
  relogio = criarRelogio({ aparelhoId: "aparelho-a", agora: () => agora++ });
});

const ctx = (hlc = relogio.gerar()): ContextoEscrita => ({ hlc, aparelhoId: "aparelho-a", novoId });

/** Faz o papel do comando Rust `executar_lote`: tudo numa transação, numa conexão só. */
function executarLote(lote: ComandoSql[]): number[] {
  db.exec("BEGIN");
  try {
    const linhas = lote.map((c) => Number(db.prepare(c.sql).run(...c.args).changes));
    db.exec("COMMIT");
    return linhas;
  } catch (erro) {
    db.exec("ROLLBACK");
    throw erro;
  }
}

const lerTarefa = () =>
  db.prepare("SELECT * FROM tarefa WHERE id = ?").get(TAREFA_ID) as Record<string, unknown> | undefined;
const operacoes = () =>
  db.prepare("SELECT * FROM operacao ORDER BY hlc, campo").all() as Record<string, string>[];

function criarTarefa(campos: Record<string, unknown> = {}) {
  const c = ctx();
  executarLote(
    montarLoteCriacao(
      "tarefa",
      TAREFA_ID,
      {
        espaco_id: ESPACO_PADRAO_ID,
        area_id: AREA_PESSOAL_ID,
        titulo: "Lavar a louça",
        ordem: "a0",
        ...(campos as object),
      },
      c,
    ),
  );
  return c.hlc;
}

describe("montarLoteCriacao", () => {
  it("grava a linha com o HLC de cada campo e uma operação por campo", () => {
    const hlc = criarTarefa({ tags: ["casa"], adiamentos: 0 });

    const linha = lerTarefa();
    expect(linha).toMatchObject({
      titulo: "Lavar a louça",
      tags: '["casa"]',
      adiamentos: 0,
      apagado_em: null,
    });
    expect(JSON.parse(linha?.hlc as string)).toEqual({
      espaco_id: hlc,
      area_id: hlc,
      titulo: hlc,
      ordem: hlc,
      tags: hlc,
      adiamentos: hlc,
    });

    const ops = operacoes();
    expect(ops.map((o) => o.campo).sort()).toEqual(
      ["adiamentos", "area_id", "espaco_id", "ordem", "tags", "titulo"].sort(),
    );
    for (const op of ops) {
      expect(op).toMatchObject({
        entidade: "tarefa",
        entidade_id: TAREFA_ID,
        hlc,
        aparelho_id: "aparelho-a",
      });
      expect(ehUuidV7(op.id as string)).toBe(true);
    }
    expect(ops.find((o) => o.campo === "titulo")?.valor).toBe('"Lavar a louça"');
    expect(ops.find((o) => o.campo === "tags")?.valor).toBe('["casa"]');
  });

  it("não grava nada se a linha for inválida (transação)", () => {
    expect(() => criarTarefa({ quando: "amanha" })).toThrow(/CHECK/);
    expect(lerTarefa()).toBeUndefined();
    expect(operacoes()).toEqual([]);
  });
});

describe("montarLoteAlteracao", () => {
  it("muda só os campos dados e registra uma operação por campo", () => {
    const hlcCriacao = criarTarefa();
    const c = ctx();
    const linhas = executarLote(
      montarLoteAlteracao("tarefa", TAREFA_ID, { titulo: "Louça", quando: "hoje" }, c),
    );

    expect(linhas).toEqual([1, 1, 1, 1]);
    const linha = lerTarefa();
    expect(linha).toMatchObject({ titulo: "Louça", quando: "hoje", ordem: "a0" });
    expect(JSON.parse(linha?.hlc as string)).toMatchObject({
      titulo: c.hlc,
      quando: c.hlc,
      ordem: hlcCriacao,
    });
    const novas = operacoes().filter((o) => o.hlc === c.hlc);
    expect(novas.map((o) => [o.campo, o.valor])).toEqual([
      ["quando", '"hoje"'],
      ["titulo", '"Louça"'],
    ]);
  });

  it("apagar é uma alteração de apagado_em", () => {
    criarTarefa();
    executarLote(montarLoteAlteracao("tarefa", TAREFA_ID, { apagado_em: 1_765_584_100_000 }, ctx()));
    expect(lerTarefa()?.apagado_em).toBe(1_765_584_100_000);
  });

  it("aceita nulo e grava a operação com valor null", () => {
    criarTarefa({ notas: "algo" });
    executarLote(montarLoteAlteracao("tarefa", TAREFA_ID, { notas: null }, ctx()));
    expect(lerTarefa()?.notas).toBeNull();
    expect(operacoes().at(-1)).toMatchObject({ campo: "notas", valor: "null" });
  });

  it("HLC mais antigo que o do campo não muda a linha nem entra no log (LWW)", () => {
    const antigo = relogio.gerar();
    criarTarefa();
    const antes = operacoes().length;

    const linhas = executarLote(montarLoteAlteracao("tarefa", TAREFA_ID, { titulo: "Velho" }, ctx(antigo)));

    expect(linhas).toEqual([0, 0]);
    expect(lerTarefa()?.titulo).toBe("Lavar a louça");
    expect(operacoes()).toHaveLength(antes);
  });

  it("campo nunca alterado (semente, HLC ausente) perde para qualquer alteração", () => {
    executarLote(montarLoteAlteracao("area", AREA_PESSOAL_ID, { nome: "Casa" }, ctx()));
    expect(db.prepare("SELECT nome FROM area WHERE id = ?").get(AREA_PESSOAL_ID)).toEqual({ nome: "Casa" });
    expect(operacoes()).toHaveLength(1);
  });

  it("linha inexistente: nada muda e nada entra no log", () => {
    expect(executarLote(montarLoteAlteracao("tarefa", TAREFA_ID, { titulo: "x" }, ctx()))).toEqual([0, 0]);
    expect(operacoes()).toEqual([]);
  });
});

describe("validação", () => {
  it("recusa entidade fora das tabelas sincronizadas", () => {
    expect(() => montarLoteCriacao("operacao", TAREFA_ID, { campo: "x" }, ctx())).toThrow(/entidade/);
    expect(() => montarLoteAlteracao("tarefa; DROP TABLE x", TAREFA_ID, { titulo: "x" }, ctx())).toThrow(
      /entidade/,
    );
  });

  it("recusa nomes de campo que poderiam injetar SQL, campos reservados e escrita vazia", () => {
    expect(() => montarLoteAlteracao("tarefa", TAREFA_ID, { "titulo = 'x', notas": "y" }, ctx())).toThrow(
      /campo inválido/,
    );
    expect(() => montarLoteAlteracao("tarefa", TAREFA_ID, { hlc: "{}" }, ctx())).toThrow(/reservado/);
    expect(() => montarLoteCriacao("tarefa", TAREFA_ID, { id: "outro" }, ctx())).toThrow(/reservado/);
    expect(() => montarLoteAlteracao("tarefa", TAREFA_ID, {}, ctx())).toThrow(/sem campos/);
  });

  it("recusa número não finito", () => {
    expect(() => montarLoteAlteracao("tarefa", TAREFA_ID, { adiamentos: Number.NaN }, ctx())).toThrow(
      /número inválido/,
    );
  });
});
