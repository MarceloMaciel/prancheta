// Tela Tarefas (T2.3): Hoje, Esta semana e Algum dia, reordenáveis. "Sem quando" junta as que têm
// prazo ou repetição mas nenhum "quando"; só aparece se tiver alguma. As adiadas (T2.9) somem até
// o dia em que voltam; o resumo diz quantas são, para nada parecer sumido.

import {
  agruparPorQuando,
  chaveParaMover,
  dataLocalDe,
  estaAdiada,
  filtrarPorArea,
  filtrarPorTag,
  type GrupoTarefas,
  mesmaTag,
  naCaixaDeEntrada,
  pendente,
  type Quando,
  situacaoDaRecorrencia,
  type Tarefa,
  tagsEmUso,
} from "@prancheta/dominio";
import { useState } from "react";
import { FiltroTag } from "../componentes/FiltroTag";
import type { Dados } from "../dados/useDados";
import { ItemTarefa } from "./ItemTarefa";
import { NOMES_QUANDO, plural, resumoDaTag, resumoDoFiltro } from "./textos";

interface Props {
  dados: Dados;
  aoConcluir: (tarefa: Tarefa) => void;
  aoAbrir: (id: string) => void;
  /** Resolve depois de gravar e recarregar a lista. */
  aoEditar: (id: string, mudancas: { quando?: Quando | null; ordem?: string }) => Promise<unknown>;
}

const TITULOS: Record<GrupoTarefas, string> = { ...NOMES_QUANDO, sem_quando: "Sem quando" };

export function Tarefas({ dados, aoConcluir, aoAbrir, aoEditar }: Props) {
  const [ordenando, setOrdenando] = useState<GrupoTarefas | null>(null);
  // A nova posição sai da lista na tela; um segundo toque antes de recarregar usaria a ordem antiga.
  const [movendo, setMovendo] = useState(false);
  const mover = (id: string, ordem: string) => {
    setMovendo(true);
    void aoEditar(id, { ordem }).finally(() => setMovendo(false));
  };
  const [algumDiaAberto, setAlgumDiaAberto] = useState(false);
  const [tagEscolhida, setTagEscolhida] = useState<string | null>(null);
  const hoje = dataLocalDe(Date.now());

  const foraDaCaixa = dados.tarefas.filter((t) => pendente(t) && !naCaixaDeEntrada(t));
  const { visiveis: daArea, escondidas } = filtrarPorArea(
    foraDaCaixa,
    dados.filtro,
    dados.areas,
    dados.areaPadraoId,
  );
  const tags = tagsEmUso(daArea);
  // Se nenhuma tarefa da lista tem mais a tag escolhida, vale sem filtro, para nada parecer sumido.
  const tag = tags.find((t) => tagEscolhida !== null && mesmaTag(t, tagEscolhida)) ?? null;
  const visiveis = tag === null ? daArea : filtrarPorTag(daArea, tag);
  const grupos = agruparPorQuando(visiveis, hoje);
  const mostradas = visiveis.length - grupos.adiadas;
  const semATag = daArea.filter((t) => !estaAdiada(t, hoje)).length - mostradas;

  const secao = (grupo: GrupoTarefas) => {
    const lista = grupos[grupo];
    if (grupo === "sem_quando" && lista.length === 0) return null;
    const fechado = grupo === "algum_dia" && !algumDiaAberto && lista.length > 0;
    const ordenandoAqui = ordenando === grupo;
    return (
      <section key={grupo} className="secao" aria-labelledby={`secao-${grupo}`}>
        <header className="secao-topo">
          <h2 id={`secao-${grupo}`}>{TITULOS[grupo]}</h2>
          <span className="secao-contagem">{lista.length}</span>
          {fechado ? (
            <button type="button" className="botao-texto secao-acao" onClick={() => setAlgumDiaAberto(true)}>
              {plural(lista.length, "guardada", "guardadas")} · toque para ver
            </button>
          ) : (
            lista.length > 1 && (
              <button
                type="button"
                className="botao-texto secao-acao"
                aria-pressed={ordenandoAqui}
                onClick={() => setOrdenando(ordenandoAqui ? null : grupo)}
              >
                {ordenandoAqui ? "Pronto" : "Ordenar"}
              </button>
            )
          )}
        </header>
        {grupo === "sem_quando" && <p className="secao-dica">Têm prazo ou repetição, mas nenhum "quando".</p>}
        {!fechado && lista.length > 0 && (
          <ul className="lista">
            {lista.map((t, i) => (
              <ItemTarefa
                key={t.id}
                tarefa={t}
                areas={dados.areas}
                areaPadraoId={dados.areaPadraoId}
                hoje={hoje}
                situacao={situacaoDaRecorrencia(t, dados.ocorrencias.get(t.id) ?? [], hoje)}
                aoConcluir={() => aoConcluir(t)}
                aoAbrir={() => aoAbrir(t.id)}
                aoTrocarQuando={(quando) => void aoEditar(t.id, { quando })}
                mover={
                  ordenandoAqui
                    ? {
                        subir:
                          i > 0 && !movendo ? () => mover(t.id, chaveParaMover(lista, i, i - 1)) : undefined,
                        descer:
                          i < lista.length - 1 && !movendo
                            ? () => mover(t.id, chaveParaMover(lista, i, i + 1))
                            : undefined,
                      }
                    : undefined
                }
              />
            ))}
          </ul>
        )}
        {lista.length === 0 && grupo !== "sem_quando" && <p className="secao-vazia">Nada aqui.</p>}
      </section>
    );
  };

  return (
    <>
      <h1>Tarefas</h1>
      <p className="resumo">
        {resumoDoFiltro(mostradas, escondidas, dados.filtro, dados.areas, {
          um: "para fazer",
          varios: "para fazer",
          semFiltro: "Uma coisa de cada vez.",
        })}
        {tag !== null && ` ${resumoDaTag(tag, semATag)}`}
        {grupos.adiadas > 0 &&
          ` Mais ${plural(grupos.adiadas, "adiada, que volta", "adiadas, que voltam")} no dia certo.`}
      </p>
      <FiltroTag tags={tags} ativa={tag} aoTrocar={setTagEscolhida} />
      {mostradas === 0 && tag === null && (
        <p className="vazio">
          Nenhuma tarefa com "quando" por aqui. O que você capturar vai para a Caixa de entrada; de lá, um
          toque traz para Hoje, Esta semana ou Algum dia.
        </p>
      )}
      <div className="secoes">{(["hoje", "semana", "algum_dia", "sem_quando"] as const).map(secao)}</div>
    </>
  );
}
