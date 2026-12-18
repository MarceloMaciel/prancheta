// Seletor de área (T2.12) na criação e no detalhe. Só áreas ativas; a atual aparece mesmo que
// arquivada, para o valor nunca ficar em branco.

import type { Area } from "@prancheta/dominio";
import type { CSSProperties } from "react";
import { corDaArea } from "./MarcadorArea";

interface Props {
  areas: readonly Area[];
  valor: string;
  aoTrocar: (areaId: string) => void;
  rotulo?: string;
  className?: string;
}

export function SeletorArea({ areas, valor, aoTrocar, rotulo = "Área", className = "" }: Props) {
  const opcoes = areas.filter((a) => a.arquivadaEm === null || a.id === valor);
  const atual = areas.find((a) => a.id === valor);
  return (
    <span
      className={`seletor-area ${className}`}
      style={atual ? ({ "--cor-da-area": corDaArea(atual.cor) } as CSSProperties) : undefined}
    >
      <span className="ponto-area" aria-hidden="true" />
      <select aria-label={rotulo} value={valor} onChange={(e) => aoTrocar(e.target.value)}>
        {opcoes.map((a) => (
          <option key={a.id} value={a.id}>
            {a.nome}
          </option>
        ))}
      </select>
    </span>
  );
}
