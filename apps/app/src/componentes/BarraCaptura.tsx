// Criação rápida com uma linha (T2.1, T2.2): só título, sem parser (o parser chega na C5.4).
// A tarefa nasce na área padrão (não na do filtro) e a área pode ser trocada antes de salvar.

import type { Area } from "@prancheta/dominio";
import { useState } from "react";
import { IconeMais } from "./Icones";
import { SeletorArea } from "./SeletorArea";

interface Props {
  areas: readonly Area[];
  areaPadraoId: string;
  /** Devolve `true` se salvou (aí o campo limpa). */
  aoCriar: (titulo: string, areaId: string) => Promise<boolean>;
}

export function BarraCaptura({ areas, areaPadraoId, aoCriar }: Props) {
  const [texto, setTexto] = useState("");
  const [areaId, setAreaId] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const area = areaId ?? areaPadraoId;

  return (
    <form
      className="barra-captura"
      onSubmit={async (e) => {
        e.preventDefault();
        if (texto.trim() === "" || salvando) return;
        setSalvando(true);
        const ok = await aoCriar(texto, area);
        setSalvando(false);
        if (ok) {
          setTexto("");
          setAreaId(null);
        }
      }}
    >
      <SeletorArea areas={areas} valor={area} aoTrocar={setAreaId} rotulo="Área da nova tarefa" />
      <input
        className="barra-captura-texto"
        type="text"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Capturar algo…"
        aria-label="Nova tarefa"
        enterKeyHint="done"
      />
      <button type="submit" className="botao-icone botao-contorno" aria-label="Guardar" disabled={salvando}>
        <IconeMais />
      </button>
    </form>
  );
}
