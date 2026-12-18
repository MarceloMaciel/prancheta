// Prazo na lista (T2.4). Vencido usa `cor.atraso-suave`, nunca vermelho (invariante 6):
// `Prazo.test.tsx` confere a classe e o CSS dela.

import { type DataLocal, descreverPrazo } from "@prancheta/dominio";

export function Prazo({ prazo, hoje }: { prazo: DataLocal; hoje: DataLocal }) {
  const { curto, longo, vencido } = descreverPrazo(prazo, hoje);
  return (
    <span className={vencido ? "prazo prazo-atraso" : "prazo"} title={longo}>
      prazo {curto}
    </span>
  );
}
