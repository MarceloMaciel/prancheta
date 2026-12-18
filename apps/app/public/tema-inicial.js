// Aplica tema e modo antes do primeiro desenho (T2.11), para a tela não piscar no tema errado.
// Script clássico e síncrono no <head>: o CSP não aceita script embutido no HTML.
// Mesma regra de `resolverAparencia` em src/tema.ts; se mudar lá, mude aqui.
(() => {
  const disponiveis = ["eletrico"];
  let tema = null;
  let modo = null;
  try {
    tema = localStorage.getItem("prancheta.tema");
    modo = localStorage.getItem("prancheta.modo");
  } catch {
    // sem localStorage: vale o padrão
  }
  if (modo !== "claro" && modo !== "escuro") {
    modo = window.matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
  }
  const raiz = document.documentElement;
  raiz.dataset.tema = disponiveis.includes(tema) ? tema : "eletrico";
  raiz.dataset.modo = modo;
})();
