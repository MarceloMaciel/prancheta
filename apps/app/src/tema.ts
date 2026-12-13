// Tema padrão (Elétrico) com o modo seguindo o sistema em tempo real (arquitetura §12.1).
// A escolha de tema e modo pelo usuário chega na T2.11.

export function acompanharModoDoSistema() {
  const escuro = window.matchMedia("(prefers-color-scheme: dark)");
  const aplicar = () => {
    document.documentElement.dataset.modo = escuro.matches ? "escuro" : "claro";
  };
  aplicar();
  escuro.addEventListener("change", aplicar);
}
