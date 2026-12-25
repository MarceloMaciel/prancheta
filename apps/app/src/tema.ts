// Modo claro/escuro (T2.11, arquitetura §12.1). Preferência deste aparelho, fora da sync, no
// `localStorage` do WebView. `public/tema-inicial.js` aplica a mesma regra antes do primeiro
// desenho, para não piscar; aqui ficam a troca pelos Ajustes e o acompanhamento do sistema.
// O tema é um só, fixo no `data-tema` do `index.html` (como criar outro: `design/README.md`).

export type PreferenciaModo = "sistema" | "claro" | "escuro";
export type Modo = "claro" | "escuro";

/** Mesma chave de `public/tema-inicial.js`. */
export const CHAVE_MODO = "prancheta.modo";

/** Modo que vale: "sistema" (ou desconhecido) segue o claro/escuro do aparelho. */
export function resolverModo(modo: string | null, sistemaEscuro: boolean): Modo {
  if (modo === "claro" || modo === "escuro") return modo;
  return sistemaEscuro ? "escuro" : "claro";
}

export function lerPreferenciaModo(): PreferenciaModo {
  const modo = localStorage.getItem(CHAVE_MODO);
  return modo === "claro" || modo === "escuro" ? modo : "sistema";
}

const sistema = () => window.matchMedia("(prefers-color-scheme: dark)");

function aplicar(): void {
  document.documentElement.dataset.modo = resolverModo(localStorage.getItem(CHAVE_MODO), sistema().matches);
}

/** Troca na hora, sem recarregar: só muda `data-modo` na raiz. */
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
