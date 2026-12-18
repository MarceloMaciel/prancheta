// Tema e modo (T2.11, arquitetura §12.1). Preferência deste aparelho, fora da sync, no
// `localStorage` do WebView. `public/tema-inicial.js` aplica a mesma regra antes do primeiro
// desenho, para não piscar; aqui ficam a troca pelos Ajustes e o acompanhamento do sistema.

export const TEMAS = [
  { id: "eletrico", nome: "Elétrico", descricao: "Branco frio, azul e lima.", disponivel: true },
  { id: "papel", nome: "Papel e caneta", descricao: "Papel claro e tinta azul.", disponivel: false },
  { id: "mare", nome: "Maré", descricao: "Areia, céu e água.", disponivel: false },
] as const;

export type Tema = (typeof TEMAS)[number]["id"];
export type PreferenciaModo = "sistema" | "claro" | "escuro";
export type Modo = "claro" | "escuro";

export const TEMA_PADRAO: Tema = "eletrico";
/** Mesmas chaves de `public/tema-inicial.js`. */
export const CHAVE_TEMA = "prancheta.tema";
export const CHAVE_MODO = "prancheta.modo";

export interface Aparencia {
  tema: Tema;
  modo: Modo;
}

/**
 * Tema e modo que valem: tema desconhecido ou ainda sem tokens vira o padrão (Elétrico); modo
 * "sistema" (ou desconhecido) segue o claro/escuro do aparelho.
 */
export function resolverAparencia(
  tema: string | null,
  modo: string | null,
  sistemaEscuro: boolean,
): Aparencia {
  const escolhido = TEMAS.find((t) => t.id === tema && t.disponivel);
  const fixo = modo === "claro" || modo === "escuro" ? modo : null;
  return { tema: escolhido?.id ?? TEMA_PADRAO, modo: fixo ?? (sistemaEscuro ? "escuro" : "claro") };
}

export function lerPreferenciaModo(): PreferenciaModo {
  const modo = localStorage.getItem(CHAVE_MODO);
  return modo === "claro" || modo === "escuro" ? modo : "sistema";
}

export function lerTema(): Tema {
  return resolverAparencia(localStorage.getItem(CHAVE_TEMA), null, false).tema;
}

const sistema = () => window.matchMedia("(prefers-color-scheme: dark)");

function aplicar(): void {
  const { tema, modo } = resolverAparencia(
    localStorage.getItem(CHAVE_TEMA),
    localStorage.getItem(CHAVE_MODO),
    sistema().matches,
  );
  document.documentElement.dataset.tema = tema;
  document.documentElement.dataset.modo = modo;
}

/** Troca na hora, sem recarregar: só muda `data-tema`/`data-modo` na raiz. */
export function escolherTema(tema: Tema): void {
  localStorage.setItem(CHAVE_TEMA, tema);
  aplicar();
}

export function escolherModo(modo: PreferenciaModo): void {
  if (modo === "sistema") localStorage.removeItem(CHAVE_MODO);
  else localStorage.setItem(CHAVE_MODO, modo);
  aplicar();
}

/** Aplica a preferência e, no modo "sistema", acompanha o claro/escuro do aparelho em tempo real. */
export function acompanharAparencia(): void {
  aplicar();
  sistema().addEventListener("change", aplicar);
}
