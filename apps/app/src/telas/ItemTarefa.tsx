// Item da lista de tarefas: concluir, abrir o detalhe, trocar o "quando" e (ordenando) mover.

import {
  type Area,
  areaDeExibicao,
  type DataLocal,
  QUANDO,
  type Quando,
  type Tarefa,
} from "@prancheta/dominio";
import { IconeDescer, IconeSubir } from "../componentes/Icones";
import { MarcadorArea } from "../componentes/MarcadorArea";
import { Prazo } from "../componentes/Prazo";
import { NOMES_QUANDO } from "./textos";

interface Props {
  tarefa: Tarefa;
  areas: readonly Area[];
  areaPadraoId: string;
  hoje: DataLocal;
  aoConcluir: () => void;
  aoAbrir: () => void;
  aoTrocarQuando: (quando: Quando | null) => void;
  /** Presente só no modo de ordenar. */
  mover?: { subir?: () => void; descer?: () => void };
}

export function ItemTarefa(p: Props) {
  const { tarefa } = p;
  return (
    <li className="item">
      <button
        type="button"
        className="item-concluir"
        onClick={p.aoConcluir}
        aria-label={`Concluir: ${tarefa.titulo}`}
      >
        <span className="item-circulo" />
      </button>
      <button type="button" className="item-corpo" onClick={p.aoAbrir}>
        <span className="item-titulo">{tarefa.titulo}</span>
        <span className="item-meta">
          {tarefa.prazo && <Prazo prazo={tarefa.prazo} hoje={p.hoje} />}
          <MarcadorArea area={areaDeExibicao(tarefa.areaId, p.areas, p.areaPadraoId)} />
        </span>
      </button>
      {p.mover ? (
        <span className="item-mover">
          <button
            type="button"
            className="botao-icone"
            onClick={p.mover.subir}
            disabled={!p.mover.subir}
            aria-label={`Subir: ${tarefa.titulo}`}
          >
            <IconeSubir />
          </button>
          <button
            type="button"
            className="botao-icone"
            onClick={p.mover.descer}
            disabled={!p.mover.descer}
            aria-label={`Descer: ${tarefa.titulo}`}
          >
            <IconeDescer />
          </button>
        </span>
      ) : (
        <select
          className="item-quando"
          aria-label={`Quando: ${tarefa.titulo}`}
          value={tarefa.quando ?? ""}
          onChange={(e) => p.aoTrocarQuando((e.target.value || null) as Quando | null)}
        >
          {QUANDO.map((q) => (
            <option key={q} value={q}>
              {NOMES_QUANDO[q]}
            </option>
          ))}
          <option value="">{tarefa.prazo || tarefa.recorrencia ? "Sem quando" : "Caixa de entrada"}</option>
        </select>
      )}
    </li>
  );
}
