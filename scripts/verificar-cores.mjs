// T2.11 / arquitetura §12.1: nenhuma cor crua fora de `design/tokens`. Componentes usam só os
// tokens semânticos (variáveis CSS). Falha com `#hex`, `rgb(`/`rgba(`/`hsl(`/`hsla(` ou cor
// nomeada do CSS (`red`, `white`…) em CSS, TS, TSX, JS e HTML de `apps/` e `packages/`.
// Cor nomeada só conta em CSS e em `style` (valor de propriedade de cor), para não pegar palavras
// comuns no código. Testes ficam de fora. Roda no `pnpm verificar` e na CI.

import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const PASTAS = ["apps", "packages"];
const IGNORAR = new Set(["node_modules", "dist", "src-tauri"]);
const EXTENSOES = /\.(css|ts|tsx|js|mjs|html)$/;

// Cores nomeadas do CSS Color 4 (sem `transparent` e `currentColor`, que não são cor de tema).
const NOMEADAS = `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue
blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan
darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen
darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey
darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink
indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral
lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen
lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta
maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin
navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red
rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue
slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
whitesmoke yellow yellowgreen`.split(/\s+/);

const PROPRIEDADES_DE_COR =
  "color|background|background-color|border|border-(?:top|right|bottom|left)(?:-color)?|border-color|" +
  "outline|outline-color|fill|stroke|box-shadow|text-shadow|caret-color|accent-color|text-decoration(?:-color)?|" +
  "backgroundColor|borderColor|outlineColor|boxShadow|textShadow|caretColor|accentColor";

const SEMPRE = [
  { re: /#[0-9a-fA-F]{3,8}\b/g, nome: "cor hexadecimal" },
  { re: /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\s*\(/g, nome: "função de cor" },
];
// Propriedade de cor (CSS `color: red` ou objeto `color: "red"`) com valor que contém cor nomeada.
const NOMEADA = new RegExp(`(?:^|[\\s{;,])(?:${PROPRIEDADES_DE_COR})\\s*:\\s*["'\`]?([^;}\\n"'\`]*)`, "g");
const PALAVRA_NOMEADA = new RegExp(`(?<![\\w-])(?:${NOMEADAS.join("|")})(?![\\w-])`, "i");

/** Troca comentários por espaços, mantendo as quebras de linha. */
function semComentarios(texto) {
  const apagar = (trecho) => trecho.replace(/[^\n]/g, " ");
  return texto
    .replace(/\/\*[\s\S]*?\*\//g, apagar)
    .replace(/<!--[\s\S]*?-->/g, apagar)
    .replace(/(^|[^:"'`])\/\/.*$/gm, (m, antes) => antes + apagar(m.slice(antes.length)));
}

function* arquivos(pasta) {
  for (const entrada of readdirSync(pasta, { withFileTypes: true })) {
    if (IGNORAR.has(entrada.name)) continue;
    const caminho = join(pasta, entrada.name);
    if (entrada.isDirectory()) yield* arquivos(caminho);
    else if (EXTENSOES.test(entrada.name) && !/\.test\.[jt]sx?$/.test(entrada.name)) yield caminho;
  }
}

export function procurarCores(texto) {
  const limpo = semComentarios(texto);
  const achados = [];
  const linha = (indice) => limpo.slice(0, indice).split("\n").length;
  for (const { re, nome } of SEMPRE) {
    for (const m of limpo.matchAll(re)) achados.push({ linha: linha(m.index), nome, trecho: m[0] });
  }
  for (const m of limpo.matchAll(NOMEADA)) {
    const valor = m[1] ?? "";
    // Dentro de var(--…) o nome é de token, não cor: tira antes de procurar.
    const palavra = PALAVRA_NOMEADA.exec(valor.replace(/var\([^)]*\)/g, ""));
    if (palavra) achados.push({ linha: linha(m.index), nome: "cor nomeada", trecho: palavra[0] });
  }
  return achados;
}

const executadoDireto = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (executadoDireto) {
  const violacoes = [];
  for (const pasta of PASTAS) {
    for (const arquivo of arquivos(join(RAIZ, pasta))) {
      const nome = relative(RAIZ, arquivo).split(sep).join("/");
      for (const a of procurarCores(readFileSync(arquivo, "utf8"))) {
        violacoes.push(`${nome}:${a.linha}: ${a.nome} "${a.trecho}"`);
      }
    }
  }
  if (violacoes.length > 0) {
    console.error("Cor crua fora de design/tokens (§12.1). Use um token semântico (var(--cor-…)):");
    for (const v of violacoes) console.error(`  ${v}`);
    process.exit(1);
  }
  console.log("Cores só por tokens: ok");
}
