// S1.6 · partes comuns às páginas React e Svelte: o conteúdo de ~5.000 palavras,
// as extensões do TipTap e o medidor de latência de digitação.

import type { Extensions } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import StarterKit from "@tiptap/starter-kit";

export const extensoes: Extensions = [StarterKit, TaskList, TaskItem.configure({ nested: true })];

const PALAVRAS = (
  "a casa do lado tem um jardim com flores que a vizinha rega toda manhã antes do trabalho " +
  "lembrar de pagar a conta de luz e de marcar o dentista para a próxima semana sem falta " +
  "estudar o capítulo sobre sincronização e anotar as dúvidas para conversar com o grupo " +
  "comprar pão leite café e frutas na feira de sábado porque durante a semana não dá tempo " +
  "organizar a gaveta de documentos separar os recibos e guardar as garantias numa pasta só"
).split(" ");

/** Gera um texto determinístico (sempre igual) com ~`palavras` palavras. */
function frase(semente: number, tamanho: number): string {
  const p: string[] = [];
  for (let i = 0; i < tamanho; i++) p.push(PALAVRAS[(semente * 7 + i * 13) % PALAVRAS.length]);
  const texto = p.join(" ");
  return texto[0].toUpperCase() + texto.slice(1) + ".";
}

/** HTML com títulos, parágrafos, listas e checklists, somando ~5.000 palavras. */
export function conteudoGrande(palavras = 5000): string {
  const partes: string[] = [];
  let total = 0;
  let secao = 0;
  while (total < palavras) {
    secao++;
    partes.push(`<h2>Seção ${secao}</h2>`);
    for (let p = 0; p < 3; p++) {
      const tamanho = 40 + ((secao + p) % 5) * 10;
      partes.push(`<p>${frase(secao * 10 + p, tamanho)} ${frase(secao * 10 + p + 5, tamanho / 2)}</p>`);
      total += tamanho * 1.5;
    }
    partes.push(
      "<ul>" +
        [1, 2, 3].map((i) => `<li><p>${frase(secao + i, 8)}</p></li>`).join("") +
        "</ul>",
    );
    partes.push(
      '<ul data-type="taskList">' +
        [1, 2, 3]
          .map(
            (i) =>
              `<li data-type="taskItem" data-checked="${(secao + i) % 2 === 0}"><p>${frase(secao * 3 + i, 6)}</p></li>`,
          )
          .join("") +
        "</ul>",
    );
    total += 42;
  }
  return partes.join("");
}

export const contarPalavras = (texto: string) => texto.split(/\s+/).filter(Boolean).length;

/**
 * Latência de digitação: do evento `beforeinput` (o teclado entregou o caractere) até o
 * quadro seguinte à atualização do editor (o caractere aparece). Também conta eventos de
 * composição (IME), que é onde o ProseMirror costuma dar problema nos teclados Android.
 */
export class Medidor {
  private amostras: number[] = [];
  private inicio: number | null = null;
  composicoes = 0;

  constructor(private aoAtualizar: () => void) {}

  ligar(alvo: HTMLElement) {
    alvo.addEventListener("beforeinput", (e) => {
      if (this.inicio === null) this.inicio = e.timeStamp || performance.now();
    }, true);
    alvo.addEventListener("compositionend", () => {
      this.composicoes++;
      this.aoAtualizar();
    }, true);
  }

  /** Chamar a cada transação do editor que mudou o documento. */
  aposAtualizar() {
    if (this.inicio === null) return;
    const inicio = this.inicio;
    this.inicio = null;
    requestAnimationFrame(() => {
      this.amostras.push(performance.now() - inicio);
      if (this.amostras.length > 200) this.amostras.shift();
      this.aoAtualizar();
    });
  }

  resumo(): string {
    if (!this.amostras.length) return "digite para medir";
    const v = [...this.amostras].sort((a, b) => a - b);
    const pct = (p: number) => v[Math.min(v.length - 1, Math.floor((p / 100) * v.length))].toFixed(0);
    return `${v.length} teclas · mediana ${pct(50)} ms · p95 ${pct(95)} ms · máx ${v[v.length - 1].toFixed(0)} ms · composições ${this.composicoes}`;
  }

  zerar() {
    this.amostras = [];
    this.composicoes = 0;
    this.aoAtualizar();
  }
}
