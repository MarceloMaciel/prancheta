// Avisa quando o dia vira com o app aberto (T2.8). O temporizador sozinho não basta: no celular
// ele para com a tela desligada ou o app em segundo plano, então voltar ao app também confere.

import { dataLocalDe, msAteOProximoDia } from "@prancheta/dominio";

/** Confere pelo menos de hora em hora, para pegar troca de fuso ou de relógio do aparelho. */
const MAX_ESPERA_MS = 3_600_000;

/** Chama `aoVirar` sempre que o dia local mudar. Devolve a função que para de acompanhar. */
export function acompanharViradaDoDia(aoVirar: () => void): () => void {
  let dia = dataLocalDe(Date.now());
  let temporizador: ReturnType<typeof setTimeout> | undefined;

  const conferir = () => {
    const hoje = dataLocalDe(Date.now());
    if (hoje !== dia) {
      dia = hoje;
      aoVirar();
    }
  };
  const agendar = () => {
    clearTimeout(temporizador);
    // +1 s de folga: o temporizador pode disparar um pouco antes da meia-noite.
    const espera = Math.min(msAteOProximoDia(Date.now()) + 1000, MAX_ESPERA_MS);
    temporizador = setTimeout(() => {
      conferir();
      agendar();
    }, espera);
  };
  const aoVoltar = () => {
    if (document.visibilityState === "visible") {
      conferir();
      agendar();
    }
  };

  agendar();
  document.addEventListener("visibilitychange", aoVoltar);
  return () => {
    clearTimeout(temporizador);
    document.removeEventListener("visibilitychange", aoVoltar);
  };
}
