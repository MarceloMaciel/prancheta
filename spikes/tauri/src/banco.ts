// ---------- S1.4 · SQLite (tauri-plugin-sql) ----------
//
// Spike: SQL direto do frontend para medir o plugin. No app, toda escrita passa pela
// camada de operações com HLC (invariante 1) e os IDs são UUIDv7 (invariante 2).

import Database from "@tauri-apps/plugin-sql";

type Nota = { id: string; texto: string; criado_em: number; feita?: number };

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

let db: Database | undefined;
let temFeita = false;
let editando: string | null = null;
let erroAoAbrir = "";

/** Sem isto, os botões não faziam nada quando o banco não abria (ex.: migração faltando). */
const semBanco = () => `o banco não abriu${erroAoAbrir ? ` (${erroAoAbrir})` : ""}`;

function msg(texto: string) {
  $("#sql-msg").textContent = texto;
}

async function tentar(acao: () => Promise<void>) {
  try {
    await acao();
  } catch (erro) {
    msg(`Erro: ${erro instanceof Error ? erro.message : String(erro)}`);
  }
}

async function abrir() {
  const inicio = performance.now();
  // As migrações registradas no Rust rodam aqui, no `load`.
  db = await Database.load("sqlite:spike.db");
  const msAbrir = (performance.now() - inicio).toFixed(0);

  const migracoes = await db.select<{ version: number; description: string }[]>(
    "SELECT version, description FROM _sqlx_migrations ORDER BY version",
  );
  const colunas = await db.select<{ name: string }[]>("PRAGMA table_info(nota)");
  temFeita = colunas.some((c) => c.name === "feita");
  const arquivo = await db.select<{ name: string; file: string }[]>("PRAGMA database_list");
  const [{ v }] = await db.select<{ v: string }[]>("SELECT sqlite_version() AS v");
  const [{ modo }] = await db.select<{ modo: string }[]>("SELECT journal_mode AS modo FROM pragma_journal_mode");

  $("#sql-info").innerHTML =
    `<li>Aberto em ${msAbrir} ms · SQLite ${v} · journal ${modo}</li>` +
    `<li>Migrações: ${migracoes.map((m) => `v${m.version} ${m.description}`).join(", ") || "nenhuma"}</li>` +
    `<li>Coluna <code>feita</code> (v2): ${temFeita ? "✅ existe" : "❌ não existe"}</li>` +
    `<li>Arquivo: <code>${arquivo.find((a) => a.name === "main")?.file ?? "?"}</code></li>`;
}

async function listar() {
  if (!db) throw new Error(semBanco());
  const notas = await db.select<Nota[]>(
    "SELECT * FROM nota WHERE apagado_em IS NULL ORDER BY criado_em DESC LIMIT 50",
  );
  const [{ total }] = await db.select<{ total: number }[]>(
    "SELECT count(*) AS total FROM nota WHERE apagado_em IS NULL",
  );
  $("#sql-total").textContent = `${total} notas (mostrando até 50)`;
  $("#sql-notas").replaceChildren(
    ...notas.map((n) => {
      const li = document.createElement("li");
      if (temFeita) {
        const caixa = document.createElement("input");
        caixa.type = "checkbox";
        caixa.checked = n.feita === 1;
        caixa.addEventListener("change", () =>
          tentar(async () => {
            await db!.execute("UPDATE nota SET feita = $1 WHERE id = $2", [caixa.checked ? 1 : 0, n.id]);
            await listar();
          }),
        );
        li.append(caixa, " ");
      }
      li.append(n.texto, " ");
      const editar = document.createElement("button");
      editar.textContent = "Editar";
      editar.addEventListener("click", () => {
        editando = n.id;
        $<HTMLInputElement>("#sql-texto").value = n.texto;
        $("#sql-salvar").textContent = "Salvar edição";
      });
      const apagar = document.createElement("button");
      apagar.textContent = "Apagar";
      apagar.addEventListener("click", () =>
        tentar(async () => {
          // Apagar é lógico.
          await db!.execute("UPDATE nota SET apagado_em = $1 WHERE id = $2", [Date.now(), n.id]);
          await listar();
        }),
      );
      li.append(editar, " ", apagar);
      return li;
    }),
  );
}

async function salvar() {
  if (!db) throw new Error(semBanco());
  const campo = $<HTMLInputElement>("#sql-texto");
  const texto = campo.value.trim();
  if (!texto) return;
  if (editando) {
    await db.execute("UPDATE nota SET texto = $1 WHERE id = $2", [texto, editando]);
    editando = null;
    $("#sql-salvar").textContent = "Adicionar";
  } else {
    await db.execute("INSERT INTO nota (id, texto, criado_em) VALUES ($1, $2, $3)", [
      crypto.randomUUID(),
      texto,
      Date.now(),
    ]);
  }
  campo.value = "";
  msg("");
  await listar();
}

/** Mede 100 inserções, uma chamada `execute` por linha (ida e volta pela ponte do Tauri). */
async function inserir100() {
  if (!db) throw new Error(semBanco());
  const inicio = performance.now();
  for (let i = 1; i <= 100; i++) {
    await db.execute("INSERT INTO nota (id, texto, criado_em) VALUES ($1, $2, $3)", [
      crypto.randomUUID(),
      `Carga ${i}`,
      Date.now(),
    ]);
  }
  const ms = performance.now() - inicio;
  msg(`100 inserções em ${ms.toFixed(0)} ms (${(ms / 100).toFixed(1)} ms cada)`);
  await listar();
}

/**
 * Pergunta aberta da S1.4: dá para fazer transação pelo plugin?
 * BEGIN, INSERT e ROLLBACK em chamadas separadas. O plugin usa um pool do sqlx, então cada
 * `execute` pode cair numa conexão diferente. Se a linha sobreviver ao ROLLBACK (ou o ROLLBACK
 * der erro), transação entre chamadas não é confiável e a camada de operações precisa de
 * comandos Rust próprios.
 */
async function testarTransacao() {
  if (!db) throw new Error(semBanco());
  const id = crypto.randomUUID();
  const passos: string[] = [];
  const passo = async (nome: string, sql: string, args: unknown[] = []) => {
    try {
      await db!.execute(sql, args);
      passos.push(`✅ ${nome}`);
    } catch (erro) {
      passos.push(`❌ ${nome}: ${String(erro)}`);
    }
  };
  await passo("BEGIN", "BEGIN");
  await passo("INSERT", "INSERT INTO nota (id, texto, criado_em) VALUES ($1, 'Transação (não devia ficar)', $2)", [
    id,
    Date.now(),
  ]);
  await passo("ROLLBACK", "ROLLBACK");
  const ficou = await db.select<unknown[]>("SELECT 1 FROM nota WHERE id = $1", [id]);
  passos.push(
    ficou.length
      ? "❌ a linha ficou no banco depois do ROLLBACK: transação entre chamadas não funciona"
      : "✅ a linha sumiu com o ROLLBACK",
  );
  // Limpeza do spike: se ficou, marca como apagada para não poluir a lista.
  if (ficou.length) await db.execute("UPDATE nota SET apagado_em = $1 WHERE id = $2", [Date.now(), id]);

  // Comparação: a mesma coisa num único `execute` com vários comandos.
  const id2 = crypto.randomUUID();
  try {
    await db.execute(
      `BEGIN; INSERT INTO nota (id, texto, criado_em) VALUES ('${id2}', 'Transação única', ${Date.now()}); ROLLBACK;`,
    );
    const ficou2 = await db.select<unknown[]>("SELECT 1 FROM nota WHERE id = $1", [id2]);
    passos.push(ficou2.length ? "❌ execute único: a linha ficou" : "✅ execute único: ROLLBACK funcionou");
  } catch (erro) {
    passos.push(`❌ execute único: ${String(erro)}`);
  }
  $("#sql-transacao").textContent = passos.join("\n");
  await listar();
}

export function ligarBanco() {
  $("#sql-salvar").addEventListener("click", () => tentar(salvar));
  $("#sql-texto").addEventListener("keydown", (e) => {
    if (e.key === "Enter") tentar(salvar);
  });
  $("#sql-carga").addEventListener("click", () => tentar(inserir100));
  $("#sql-transacao-testar").addEventListener("click", () => tentar(testarTransacao));
  tentar(async () => {
    try {
      await abrir();
    } catch (erro) {
      erroAoAbrir = String(erro);
      $("#sql-info").innerHTML = "<li>❌ Banco não abriu</li>";
      throw erro;
    }
    await listar();
  });
}
