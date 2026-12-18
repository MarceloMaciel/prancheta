// Marcador de área (T2.12): ponto de cor + nome. A cor nunca é o único sinal (§3.5).

import type { Area } from "@prancheta/dominio";
import type { CSSProperties } from "react";

/** `area.3` → `var(--cor-area-3)`: só tokens semânticos de design/tokens. */
export function corDaArea(cor: string): string {
  return `var(--cor-${cor.replace(".", "-")})`;
}

export function PontoArea({ cor }: { cor: string }) {
  return <span className="ponto-area" style={{ "--cor-da-area": corDaArea(cor) } as CSSProperties} />;
}

export function MarcadorArea({ area }: { area: Area | undefined }) {
  if (!area) return null;
  return (
    <span className="marcador-area">
      <PontoArea cor={area.cor} />
      {area.nome}
    </span>
  );
}
