/// <reference types="node" />
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  AREA_PESSOAL_ID,
  AREA_TRABALHO_ID,
  criarGeradorUuidV7,
  ESPACO_PADRAO_ID,
  TABELAS_SINCRONIZADAS,
} from "@prancheta/dominio";
import { describe, expect, it } from "vitest";
import { criarRelogio, maiorHlc } from "./hlc";
import {
  type ComandoSql,
  type Mudancas,
  montarLoteAlteracao,
  montarLoteCriacao,
  type Operacao,
} from "./lote";
import { type Ler, montarLoteMerge } from "./merge";

const PASTA_SQL = new URL("../../dominio/sql/", import.meta.url);
const MIGRACOES = readdirSync(PASTA_SQL)
  .filter((nome) => nome.endsWith(".sql"))
  .sort()
  .map((nome) => readFileSync(new URL(nome, PASTA_SQL), "utf8"));

const INICIO = 1_765_584_000_000;
const novoId = criarGeradorUuidV7();

/** Um aparelho: banco próprio, relógio próprio (com desvio) e a camada de operações de verdade. */
function criarAparelho(nome: string, tempo: () => number = () => INICIO, desvio = 0) {
  const db = new DatabaseSync(":memory:");
  for (const sql of MIGRACOES) db.exec(sql);
  const relogio = criarRelogio({ aparelhoId: nome, agora: () => tempo() + desvio });
  const executar = (lote: ComandoSql[]) => {
    db.exec("BEGIN");
    try {
      for (const c of lote) db.prepare(c.sql).run(...c.args);
      db.exec("COMMIT");
    } catch (erro) {
      db.exec("ROLLBACK");
      throw erro;
    }
  };
  const ler: Ler = async <T>(sql: string, args: readonly (string | number | null)[]) =>
    db.prepare(sql).all(...args) as T[];
  const ctx = () => ({ hlc: relogio.gerar(), aparelhoId: nome, novoId });

  return {
    nome,
    db,
    criar: (entidade: string, id: string, campos: Mudancas) =>
      executar(montarLoteCriacao(entidade, id, campos, ctx())),
    alterar: (entidade: string, id: string, campos: Mudancas) =>
      executar(montarLoteAlteracao(entidade, id, campos, ctx())),
    receber: async (ops: readonly Operacao[]) => {
      executar(await montarLoteMerge(ops, ler));
      const maior = maiorHlc(ops.map((o) => o.hlc));
      if (maior) relogio.receber(maior);
    },
    /** O que este aparelho enviaria: só as operações dele. */
    proprias: () =>
      db
        .prepare("SELECT * FROM operacao WHERE aparelho_id = ? ORDER BY hlc")
        .all(nome) as unknown as Operacao[],
    log: () => db.prepare("SELECT * FROM operacao ORDER BY id").all(),
    linha: (entidade: string, id: string) =>
      db.prepare(`SELECT * FROM ${entidade} WHERE id = ?`).get(id) as Record<string, unknown> | undefined,
    ids: (entidade: string) =>
      (db.prepare(`SELECT id FROM ${entidade} ORDER BY id`).all() as { id: string }[]).map((l) => l.id),
  };
}
type Aparelho = ReturnType<typeof criarAparelho>;

/** Todas as tabelas, com o `hlc` lido como objeto (a ordem das chaves do JSON não importa). */
const estado = (a: Aparelho) =>
  Object.fromEntries(
    TABELAS_SINCRONIZADAS.map((t) => [
      t,
      (a.db.prepare(`SELECT * FROM ${t} ORDER BY id`).all() as Record<string, unknown>[]).map((l) => ({
        ...l,
        hlc: JSON.parse(l.hlc as string),
      })),
    ]),
  );

const novaTarefa = (titulo: string): Mudancas => ({
  espaco_id: ESPACO_PADRAO_ID,
  area_id: AREA_PESSOAL_ID,
  titulo,
  ordem: "a0",
});

describe("montarLoteMerge", () => {
  it("cria no outro aparelho a mesma linha, com os mesmos HLCs e o mesmo log", async () => {
    const [a, b] = [criarAparelho("a"), criarAparelho("b")];
    a.criar("tarefa", "t1", { ...novaTarefa("Dentista"), tags: ["saúde"], notas: null });
    await b.receber(a.proprias());
    expect(estado(b)).toEqual(estado(a));
    expect(b.log()).toEqual(a.log());
    expect(b.proprias()).toEqual([]);
  });

  it("campos diferentes do mesmo item, alterados offline, não se perdem", async () => {
    const [a, b] = [criarAparelho("a"), criarAparelho("b")];
    a.criar("tarefa", "t1", novaTarefa("Dentista"));
    await b.receber(a.proprias());
    a.alterar("tarefa", "t1", { titulo: "Dentista às 15h" });
    b.alterar("tarefa", "t1", { quando: "hoje" });
    await a.receber(b.proprias());
    await b.receber(a.proprias());
    expect(a.linha("tarefa", "t1")).toMatchObject({ titulo: "Dentista às 15h", quando: "hoje" });
    expect(estado(b)).toEqual(estado(a));
  });

  it("mesmo campo: vale a mais recente, e a que perdeu continua no log dos dois", async () => {
    let agora = INICIO;
    const [a, b] = [criarAparelho("a", () => agora), criarAparelho("b", () => agora)];
    a.criar("tarefa", "t1", novaTarefa("Dentista"));
    await b.receber(a.proprias());
    agora += 1000;
    a.alterar("tarefa", "t1", { titulo: "Antiga" });
    agora += 1000;
    b.alterar("tarefa", "t1", { titulo: "Recente" });
    await a.receber(b.proprias());
    await b.receber(a.proprias());
    for (const aparelho of [a, b]) {
      expect(aparelho.linha("tarefa", "t1")?.titulo).toBe("Recente");
      expect(aparelho.log().map((o) => o.valor)).toContain('"Antiga"');
    }
  });

  it("alteração que chega antes da criação espera no log e vale quando o item chega", async () => {
    const [a, b, c] = [criarAparelho("a"), criarAparelho("b"), criarAparelho("c")];
    a.criar("tarefa", "t1", novaTarefa("De A"));
    await b.receber(a.proprias());
    b.alterar("tarefa", "t1", { titulo: "De B" });

    await c.receber(b.proprias());
    expect(c.linha("tarefa", "t1")).toBeUndefined();
    await c.receber(a.proprias());
    expect(c.linha("tarefa", "t1")?.titulo).toBe("De B");
  });

  it("ID determinístico: a alteração em espera vale mesmo se o item foi criado aqui", async () => {
    const [a, b, c] = [criarAparelho("a"), criarAparelho("b"), criarAparelho("c")];
    const ocorrencia = { tarefa_id: "t1", referencia: "unica" };
    a.criar("ocorrencia", "o1", ocorrencia);
    await b.receber(a.proprias());
    b.alterar("ocorrencia", "o1", { nota: "voltar em 4 meses" });

    await c.receber(b.proprias());
    c.criar("ocorrencia", "o1", ocorrencia);
    await c.receber(a.proprias());
    expect(c.linha("ocorrencia", "o1")?.nota).toBe("voltar em 4 meses");
  });

  it("alteração remota vence a semente, que não tem HLC", async () => {
    const [a, b] = [criarAparelho("a"), criarAparelho("b")];
    a.alterar("area", AREA_PESSOAL_ID, { nome: "Casa" });
    await b.receber(a.proprias());
    expect(b.linha("area", AREA_PESSOAL_ID)?.nome).toBe("Casa");
    expect(b.ids("area")).toEqual([AREA_PESSOAL_ID, AREA_TRABALHO_ID]);
  });

  it("campo ou entidade de uma versão mais nova fica no log e não trava o resto", async () => {
    const [a, b] = [criarAparelho("a"), criarAparelho("b")];
    a.criar("tarefa", "t1", novaTarefa("Dentista"));
    const ops = a.proprias();
    const base = ops[0] as Operacao;
    await b.receber([
      ...ops,
      { ...base, id: "x1", campo: "campo_futuro", valor: '"x"' },
      { ...base, id: "x2", entidade: "entidade_futura", campo: "nome", valor: '"x"' },
      // Tabela que existe, mas não sincroniza: nunca é tocada.
      { ...base, id: "x3", entidade: "preferencia_local", campo: "valor", valor: '"x"' },
    ]);
    expect(b.linha("tarefa", "t1")?.titulo).toBe("Dentista");
    expect(b.log()).toHaveLength(ops.length + 3);
    expect(b.db.prepare("SELECT * FROM preferencia_local").all()).toEqual([]);

    // Depois de atualizar o app, reaplicar o próprio log basta para o campo entrar na linha.
    b.db.exec("ALTER TABLE tarefa ADD COLUMN campo_futuro TEXT");
    await b.receber(b.log() as unknown as Operacao[]);
    expect(b.linha("tarefa", "t1")?.campo_futuro).toBe("x");
  });

  it("operação malformada recusa o lote inteiro, sem mostrar o valor no erro", async () => {
    const [a, b] = [criarAparelho("a"), criarAparelho("b")];
    a.criar("tarefa", "t1", novaTarefa("Dentista"));
    const ops = a.proprias();
    const base = ops[0] as Operacao;
    const ruins: Partial<Operacao>[] = [
      { campo: "titulo = 'x' --" },
      { campo: "hlc" },
      { hlc: "ontem" },
      { aparelho_id: "outro" },
      { valor: "segredo" },
      { valor: "true" },
      { entidade_id: "" },
    ];
    for (const ruim of ruins) {
      const erro = await b.receber([...ops, { ...base, id: "x", ...ruim }]).catch((e: unknown) => e);
      expect(erro).toBeInstanceOf(TypeError);
      expect(String(erro)).not.toContain("segredo");
    }
    expect(b.log()).toEqual([]);
    expect(b.linha("tarefa", "t1")).toBeUndefined();
  });
});

/** Gerador pseudoaleatório com semente (mulberry32): uma falha se repete pela semente. */
function criarSorteio(semente: number) {
  let s = semente;
  const proximo = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const inteiro = (n: number) => Math.floor(proximo() * n);
  return {
    inteiro,
    um: <T>(lista: readonly T[]) => lista[inteiro(lista.length)] as T,
    embaralhar<T>(lista: readonly T[]): T[] {
      const copia = [...lista];
      for (let i = copia.length - 1; i > 0; i--) {
        const j = inteiro(i + 1);
        [copia[i], copia[j]] = [copia[j] as T, copia[i] as T];
      }
      return copia;
    },
  };
}
type Sorteio = ReturnType<typeof criarSorteio>;

/** Três aparelhos com relógios desajustados, usando o app e trocando operações soltas ao acaso. */
async function simular(sorteio: Sorteio) {
  let agora = INICIO;
  const aparelhos = [0, 90_000, -90_000].map((desvio, i) => criarAparelho(`ap${i}`, () => agora, desvio));
  const mudancaDeTarefa = (): Mudancas =>
    sorteio.um<Mudancas>([
      { titulo: `Título ${sorteio.inteiro(1000)}` },
      { quando: sorteio.um(["hoje", "semana", "algum_dia", null]) },
      { tags: [`tag${sorteio.inteiro(5)}`], area_id: AREA_TRABALHO_ID },
      { apagado_em: sorteio.um([agora, null]) },
    ]);

  for (let passo = 0; passo < 40; passo++) {
    agora += sorteio.inteiro(3); // muitos eventos no mesmo ms
    const a = sorteio.um(aparelhos);
    const tarefas = a.ids("tarefa");
    const acao = sorteio.inteiro(10);
    if (acao < 2 || tarefas.length === 0) {
      a.criar("tarefa", novoId(), novaTarefa(`Nova ${passo}`));
    } else if (acao < 5) {
      a.alterar("tarefa", sorteio.um(tarefas), mudancaDeTarefa());
    } else if (acao === 5) {
      // Mesmo ID nos três aparelhos, como a ocorrência determinística.
      const id = `ocorrencia-${sorteio.inteiro(3)}`;
      if (a.linha("ocorrencia", id)) a.alterar("ocorrencia", id, { nota: `Nota ${passo}` });
      else a.criar("ocorrencia", id, { tarefa_id: "t", referencia: "unica" });
    } else if (acao === 6) {
      a.alterar("area", AREA_PESSOAL_ID, { nome: `Área ${passo}` });
    } else {
      const outro = sorteio.um(aparelhos);
      if (outro !== a) {
        await a.receber(sorteio.embaralhar(outro.proprias()).slice(0, 1 + sorteio.inteiro(8)));
      }
    }
  }
  return { aparelhos, todas: aparelhos.flatMap((a) => a.proprias()) };
}

/** Entrega todas as operações fora de ordem, em lotes de tamanho qualquer e com repetidas. */
async function entregarTudo(destino: Aparelho, todas: readonly Operacao[], sorteio: Sorteio) {
  const repetidas = todas.filter(() => sorteio.inteiro(4) === 0);
  const entrega = sorteio.embaralhar([...todas, ...repetidas]);
  while (entrega.length > 0) await destino.receber(entrega.splice(0, 1 + sorteio.inteiro(12)));
}

describe("propriedades do merge", () => {
  const SEMENTES = Array.from({ length: 60 }, (_, i) => i + 1);

  it.each(SEMENTES)("mesmas operações em qualquer ordem dão o mesmo banco (semente %i)", async (semente) => {
    const sorteio = criarSorteio(semente);
    const { aparelhos, todas } = await simular(sorteio);
    const novo = criarAparelho("novo"); // só recebe
    for (const a of [...aparelhos, novo]) await entregarTudo(a, todas, sorteio);

    const esperado = estado(novo);
    for (const a of aparelhos) {
      expect(estado(a)).toEqual(esperado);
      expect(a.log()).toEqual(novo.log());
    }

    // Conferência independente do merge: cada campo tem o valor da operação de maior HLC.
    const vencedoras = new Map<string, Operacao>();
    for (const op of [...todas].sort((x, y) => (x.hlc < y.hlc ? -1 : 1))) {
      vencedoras.set(`${op.entidade}/${op.entidade_id}/${op.campo}`, op);
    }
    for (const op of vencedoras.values()) {
      const valor = JSON.parse(op.valor) as unknown;
      expect(novo.linha(op.entidade, op.entidade_id)?.[op.campo]).toEqual(
        Array.isArray(valor) ? JSON.stringify(valor) : valor,
      );
    }

    // Idempotência: receber tudo de novo não muda nada.
    await novo.receber(todas);
    expect(estado(novo)).toEqual(esperado);
    expect(novo.log()).toHaveLength(todas.length);
  });
});
