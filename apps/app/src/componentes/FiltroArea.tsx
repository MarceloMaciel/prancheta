// Filtro de área no topo das telas (T2.12, §3.5): Tudo ou uma área. Global e lembrado por aparelho.
// O ativo mostra nome e cor da área, para nada parecer sumido.

import type { Area, FiltroArea as Filtro } from "@prancheta/dominio";
import type { CSSProperties } from "react";
import { corDaArea, PontoArea } from "./MarcadorArea";

interface Props {
  areas: readonly Area[];
  filtro: Filtro;
  aoTrocar: (filtro: Filtro) => void;
}

export function FiltroArea({ areas, filtro, aoTrocar }: Props) {
  const ativas = areas.filter((a) => a.arquivadaEm === null);
  return (
    <fieldset className="filtro-area">
      <legend className="so-leitor">Filtro de área</legend>
      <button
        type="button"
        className="chip"
        aria-pressed={filtro.tipo === "tudo"}
        onClick={() => aoTrocar({ tipo: "tudo" })}
      >
        Tudo
      </button>
      {ativas.map((area) => {
        const ativo = filtro.tipo === "area" && filtro.areaId === area.id;
        return (
          <button
            key={area.id}
            type="button"
            className="chip chip-area"
            aria-pressed={ativo}
            style={{ "--cor-da-area": corDaArea(area.cor) } as CSSProperties}
            onClick={() => aoTrocar({ tipo: "area", areaId: area.id })}
          >
            <PontoArea cor={area.cor} />
            {area.nome}
          </button>
        );
      })}
    </fieldset>
  );
}
