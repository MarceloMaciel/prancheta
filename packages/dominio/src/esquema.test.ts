/// <reference types="node" />
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import {
  AREA_PESSOAL_ID,
  AREA_TRABALHO_ID,
  CONFIGURACAO_ID,
  ESPACO_PADRAO_ID,
  PREFERENCIA_APARELHO_ID,
  TABELA_PREFERENCIA_LOCAL,
  TABELAS_SINCRONIZADAS,
} from "./esquema";
import { ehUuidV7 } from "./uuid";

const SQL_V1 = readFileSync(new URL("../sql/0001_esquema_v1.sql", import.meta.url), "utf8");

let db: DatabaseSync;
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec(SQL_V1);
});

const colunas = (tabela: string) =>
  db.prepare(`PRAGMA table_info(${tabela})`).all() as { name: string; notnull: number }[];

const tarefa = (campos: Record<string, string | number | null> = {}) => ({
  id: "0193a1b2-0000-7000-8000-0000000000aa",
  espaco_id: ESPACO_PADRAO_ID,
  area_id: AREA_PESSOAL_ID,
  titulo: "Lavar a louça",
  ordem: "a0",
  ...campos,
});

function inserir(tabela: string, linha: Record<string, string | number | null>) {
  const nomes = Object.keys(linha);
  db.prepare(`INSERT INTO ${tabela} (${nomes.join(", ")}) VALUES (${nomes.map(() => "?").join(", ")})`).run(
    ...Object.values(linha),
  );
}

describe("esquema v1", () => {
  it("cria todas as tabelas de §3.2 e a de operações", () => {
    const tabelas = (
      db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table'").all() as { name: string }[]
    )
      .map((t) => t.name)
      .sort();
    expect(tabelas).toEqual([...TABELAS_SINCRONIZADAS, "operacao"].sort());
  });

  it("toda tabela sincronizada tem hlc; só área não tem apagado_em", () => {
    for (const tabela of TABELAS_SINCRONIZADAS) {
      const nomes = colunas(tabela).map((c) => c.name);
      expect(nomes, tabela).toContain("hlc");
      if (tabela !== "area" && tabela !== "configuracao") expect(nomes, tabela).toContain("apagado_em");
    }
    expect(colunas("area").map((c) => c.name)).toContain("arquivada_em");
  });

  it("area_id é obrigatório em tarefa, evento, página e fonte de calendário", () => {
    for (const tabela of ["tarefa", "evento", "pagina", "fonte_calendario"]) {
      expect(colunas(tabela).find((c) => c.name === "area_id")?.notnull, tabela).toBe(1);
    }
    expect(() => inserir("tarefa", tarefa({ area_id: null }))).toThrow(/NOT NULL/);
  });

  it("semeia Pessoal e Trabalho com IDs fixos, HLC vazio, e Pessoal como área padrão", () => {
    const areas = db.prepare("SELECT id, nome, hlc FROM area ORDER BY ordem").all();
    expect(areas).toEqual([
      { id: AREA_PESSOAL_ID, nome: "Pessoal", hlc: "{}" },
      { id: AREA_TRABALHO_ID, nome: "Trabalho", hlc: "{}" },
    ]);
    expect(db.prepare("SELECT id, area_padrao_id FROM configuracao").all()).toEqual([
      { id: CONFIGURACAO_ID, area_padrao_id: AREA_PESSOAL_ID },
    ]);
    expect(db.prepare("SELECT id FROM espaco").all()).toEqual([{ id: ESPACO_PADRAO_ID }]);
    for (const id of [ESPACO_PADRAO_ID, AREA_PESSOAL_ID, AREA_TRABALHO_ID, CONFIGURACAO_ID]) {
      expect(ehUuidV7(id)).toBe(true);
    }
  });

  it("configuracao tem uma linha só", () => {
    expect(() => inserir("configuracao", { id: "outra", area_padrao_id: AREA_PESSOAL_ID })).toThrow(/CHECK/);
  });

  it("recusa DELETE: apagar é lógico", () => {
    inserir("tarefa", tarefa());
    expect(() => db.exec("DELETE FROM tarefa")).toThrow(/apagar é lógico/);
    expect(() => db.exec("DELETE FROM area")).toThrow(/área só arquiva/);
    db.prepare("UPDATE tarefa SET apagado_em = 1 WHERE id = ?").run(tarefa().id);
  });

  it("operacao é append-only", () => {
    inserir("operacao", {
      id: "0193a1b2-0000-7000-8000-0000000000bb",
      entidade: "tarefa",
      entidade_id: tarefa().id,
      campo: "titulo",
      valor: '"Lavar a louça"',
      hlc: "001765584000000:00000:aparelho",
      aparelho_id: "aparelho",
    });
    expect(() => db.exec("UPDATE operacao SET campo = 'x'")).toThrow(/append-only/);
    expect(() => db.exec("DELETE FROM operacao")).toThrow(/append-only/);
  });

  it("valida JSON, enums e tipos (STRICT)", () => {
    expect(() => inserir("tarefa", tarefa({ hlc: "[]" }))).toThrow(/CHECK/);
    expect(() => inserir("tarefa", tarefa({ tags: "não é json" }))).toThrow(/CHECK/);
    expect(() => inserir("tarefa", tarefa({ quando: "amanha" }))).toThrow(/CHECK/);
    expect(() => inserir("tarefa", tarefa({ adiamentos: "muitos" }))).toThrow();
    expect(() => inserir("evento", { ...tarefa(), inicio: "x", fim: "y", origem: "google" })).toThrow();
  });

  it("aceita item com área ainda não recebida pela sync (sem foreign key)", () => {
    inserir("tarefa", tarefa({ area_id: "0193a1b2-0000-7000-8000-0000000000cc" }));
  });

  it("vínculo e anexo aceitam tipos de entidade futuros sem migração", () => {
    inserir("vinculo", {
      id: "0193a1b2-0000-7000-8000-0000000000dd",
      origem_tipo: "bloco",
      origem_id: "0193a1b2-0000-7000-8000-0000000000de",
      destino_tipo: "mapa_mental",
      destino_id: "0193a1b2-0000-7000-8000-0000000000df",
    });
  });

  it("o merge LWW por campo cabe num UPDATE condicional sobre a coluna hlc", () => {
    inserir("tarefa", tarefa());
    const aplicar = db.prepare(
      `UPDATE tarefa SET titulo = ?1, hlc = json_set(hlc, '$.titulo', ?2)
        WHERE id = ?3 AND coalesce(json_extract(hlc, '$.titulo'), '') < ?2`,
    );
    const id = tarefa().id;
    const ler = () => db.prepare("SELECT titulo FROM tarefa WHERE id = ?").get(id) as { titulo: string };

    expect(aplicar.run("Louça", "001765584000200:00000:a", id).changes).toBe(1);
    expect(aplicar.run("Antiga", "001765584000100:00000:b", id).changes).toBe(0); // perdeu: HLC menor
    expect(ler().titulo).toBe("Louça");
    expect(aplicar.run("Nova", "001765584000300:00000:b", id).changes).toBe(1);
    expect(ler().titulo).toBe("Nova");
  });
});

describe("migração 0002 (preferências do aparelho)", () => {
  const SQL_V2 = readFileSync(new URL("../sql/0002_preferencia_local.sql", import.meta.url), "utf8");

  it("aplica sobre a v1 e cria uma tabela local, fora da sync", () => {
    db.exec(SQL_V2);
    expect(TABELAS_SINCRONIZADAS as readonly string[]).not.toContain(TABELA_PREFERENCIA_LOCAL);
    expect(colunas(TABELA_PREFERENCIA_LOCAL).map((c) => c.name)).toEqual(["chave", "valor"]);
    inserir(TABELA_PREFERENCIA_LOCAL, { chave: PREFERENCIA_APARELHO_ID, valor: "aparelho" });
    expect(() =>
      inserir(TABELA_PREFERENCIA_LOCAL, { chave: PREFERENCIA_APARELHO_ID, valor: "outro" }),
    ).toThrow(/UNIQUE/);
  });
});

describe("migração 0003 (adiar, T2.9)", () => {
  const SQL_V2 = readFileSync(new URL("../sql/0002_preferencia_local.sql", import.meta.url), "utf8");
  const SQL_V3 = readFileSync(new URL("../sql/0003_adiada_ate.sql", import.meta.url), "utf8");

  it("acrescenta adiada_ate à tarefa, opcional, sem mexer nas linhas que já existem", () => {
    db.exec(SQL_V2);
    inserir("tarefa", tarefa());
    db.exec(SQL_V3);
    expect(colunas("tarefa").find((c) => c.name === "adiada_ate")).toMatchObject({ notnull: 0 });
    const ler = () => db.prepare("SELECT adiada_ate FROM tarefa").get() as { adiada_ate: string | null };
    expect(ler().adiada_ate).toBeNull();
    db.prepare("UPDATE tarefa SET adiada_ate = ?").run("2026-12-18");
    expect(ler().adiada_ate).toBe("2026-12-18");
  });
});

describe("migração 0004 (nota de conclusão, T2.13)", () => {
  const SQL_V2 = readFileSync(new URL("../sql/0002_preferencia_local.sql", import.meta.url), "utf8");
  const SQL_V3 = readFileSync(new URL("../sql/0003_adiada_ate.sql", import.meta.url), "utf8");
  const SQL_V4 = readFileSync(new URL("../sql/0004_nota_ocorrencia.sql", import.meta.url), "utf8");

  it("acrescenta nota à ocorrência, opcional, sem mexer nas linhas que já existem", () => {
    db.exec(SQL_V2);
    db.exec(SQL_V3);
    inserir("tarefa", tarefa());
    inserir("ocorrencia", {
      id: "0193a1b2-0000-7000-8000-0000000000bb",
      tarefa_id: tarefa().id,
      referencia: "unica",
    });
    db.exec(SQL_V4);
    expect(colunas("ocorrencia").find((c) => c.name === "nota")).toMatchObject({ notnull: 0 });
    const ler = () => db.prepare("SELECT nota FROM ocorrencia").get() as { nota: string | null };
    expect(ler().nota).toBeNull();
    db.prepare("UPDATE ocorrencia SET nota = ?").run("voltar em 4 meses");
    expect(ler().nota).toBe("voltar em 4 meses");
  });
});
