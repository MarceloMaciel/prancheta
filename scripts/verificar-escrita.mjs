// Invariante 1: toda escrita de dados passa pela camada de operações com HLC.
// Falha se aparecer SQL de escrita, `execute` do plugin SQL ou chamada a `executar_lote` fora dos
// arquivos da camada. Roda no `pnpm verificar` e na CI. Testes (*.test.ts) ficam de fora.
// Procura no arquivo inteiro (sem os comentários), então SQL quebrado em várias linhas também conta.

import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const PASTAS = ["apps", "packages"];
const PERMITIDOS = new Set(["packages/sync/src/lote.ts", "apps/app/src/dados/escrita.ts"]);
const IGNORAR = new Set(["node_modules", "dist", "src-tauri"]);

// `\s` também casa quebra de linha.
const PROIBIDOS = [
  /\bINSERT\s+(OR\s+\w+\s+)?INTO\b/gi,
  /\bUPDATE\s+\w+\s+SET\b/gi,
  /\bDELETE\s+FROM\b/gi,
  /\bREPLACE\s+INTO\b/gi,
  /\.execute\s*\(/g,
  /executar_lote/g,
];

/** Troca comentários por espaços, mantendo as quebras de linha (e os números de linha). */
function semComentarios(texto) {
  const apagar = (trecho) => trecho.replace(/[^\n]/g, " ");
  return texto.replace(/\/\*[\s\S]*?\*\//g, apagar).replace(/^[ \t]*\/\/.*$/gm, apagar);
}

function* arquivos(pasta) {
  for (const entrada of readdirSync(pasta, { withFileTypes: true })) {
    if (IGNORAR.has(entrada.name)) continue;
    const caminho = join(pasta, entrada.name);
    if (entrada.isDirectory()) yield* arquivos(caminho);
    else if (/\.(ts|tsx)$/.test(entrada.name) && !/\.test\.tsx?$/.test(entrada.name)) yield caminho;
  }
}

const violacoes = [];
for (const pasta of PASTAS) {
  for (const arquivo of arquivos(join(RAIZ, pasta))) {
    const nome = relative(RAIZ, arquivo).split(sep).join("/");
    if (PERMITIDOS.has(nome)) continue;
    const original = readFileSync(arquivo, "utf8");
    const texto = semComentarios(original);
    const linhas = original.split("\n");
    for (const re of PROIBIDOS) {
      for (const achado of texto.matchAll(re)) {
        const n = texto.slice(0, achado.index).split("\n").length;
        violacoes.push(`${nome}:${n}: ${linhas[n - 1].trim()}`);
      }
    }
  }
}

if (violacoes.length > 0) {
  console.error(
    "Escrita fora da camada de operações (invariante 1). Use escrever()/criar() de dados/escrita.ts:",
  );
  for (const v of violacoes) console.error(`  ${v}`);
  process.exit(1);
}
console.log("Escrita só pela camada de operações: ok");
