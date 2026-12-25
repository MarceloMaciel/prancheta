// Aplica o modo claro/escuro antes do primeiro desenho (T2.11), para a tela não piscar no modo errado.
// Script clássico e síncrono no <head>: o CSP não aceita script embutido no HTML.
// Mesma regra de `resolverModo` em src/tema.ts; se mudar lá, mude aqui.
(() => {
  let modo = null;
  try {
    modo = localStorage.getItem("prancheta.modo");
  } catch {
    // sem localStorage: segue o sistema
  }
  if (modo !== "claro" && modo !== "escuro") {
    modo = window.matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
  }
  document.documentElement.dataset.modo = modo;
})();
