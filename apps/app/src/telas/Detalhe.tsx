// Detalhe da tarefa (T2.1, T2.3, T2.4, T2.12): título, quando, prazo, área e notas. Cada campo
// grava ao sair dele (ou na hora, nos botões); não há botão "Salvar".
// O editor de repetição e o "Adiar" chegam no dia 5 (T2.5–T2.9); aqui a repetição só é descrita.

import {
  dataLocalDe,
  descreverPrazo,
  type EdicaoTarefa,
  QUANDO,
  recorrenciaDaTarefa,
  type Tarefa,
} from "@prancheta/dominio";
import { useEffect, useState } from "react";
import { IconeVoltar } from "../componentes/Icones";
import { SeletorArea } from "../componentes/SeletorArea";
import type { Dados } from "../dados/useDados";
import { NOMES_QUANDO } from "./textos";

interface Props {
  tarefa: Tarefa;
  dados: Dados;
  aoFechar: () => void;
  aoEditar: (mudancas: EdicaoTarefa) => void;
  aoConcluir: () => void;
  aoApagar: () => void;
}

function descreverRepeticao(tarefa: Tarefa): string {
  const rec = recorrenciaDaTarefa(tarefa);
  if (!rec) return tarefa.recorrencia ? "Repete (formato desconhecido)" : "Não repete";
  switch (rec.tipo) {
    case "data_fixa":
      return "Repete em data fixa";
    case "apos_conclusao":
      return "Repete depois de concluir";
    case "frequencia":
      return `${rec.meta}x por ${rec.periodo === "semana" ? "semana" : "mês"}`;
  }
}

export function Detalhe({ tarefa, dados, aoFechar, aoEditar, aoConcluir, aoApagar }: Props) {
  const [titulo, setTitulo] = useState(tarefa.titulo);
  const [notas, setNotas] = useState(tarefa.notas ?? "");
  // O campo de data muda a cada dígito do ano (0002, 0020, 0202, 2027): só grava ao sair dele.
  const [prazo, setPrazo] = useState(tarefa.prazo ?? "");
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const hoje = dataLocalDe(Date.now());

  // Outra tarefa aberta, ou o valor gravado mudou: o campo mostra o que está no banco.
  useEffect(() => setTitulo(tarefa.titulo), [tarefa.titulo]);
  useEffect(() => setNotas(tarefa.notas ?? ""), [tarefa.notas]);
  useEffect(() => setPrazo(tarefa.prazo ?? ""), [tarefa.prazo]);
  useEffect(() => {
    if (!confirmarApagar) return;
    const t = setTimeout(() => setConfirmarApagar(false), 4000);
    return () => clearTimeout(t);
  }, [confirmarApagar]);

  const salvarPrazo = () => {
    if (prazo !== (tarefa.prazo ?? "")) aoEditar({ prazo: prazo || null });
  };

  const salvarTitulo = () => {
    if (titulo.trim() === "") setTitulo(tarefa.titulo);
    else if (titulo !== tarefa.titulo) aoEditar({ titulo });
  };

  return (
    <article className="detalhe" aria-labelledby="detalhe-titulo">
      <button type="button" className="botao-icone" onClick={aoFechar} aria-label="Voltar">
        <IconeVoltar />
      </button>
      <label className="so-leitor" htmlFor="detalhe-titulo">
        Título
      </label>
      <input
        id="detalhe-titulo"
        className="detalhe-titulo"
        value={titulo}
        onChange={(e) => setTitulo(e.target.value)}
        onBlur={salvarTitulo}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />

      <fieldset className="grupo">
        <legend className="rotulo">Quando</legend>
        <div className="segmentado">
          {QUANDO.map((q) => (
            <button
              key={q}
              type="button"
              aria-pressed={tarefa.quando === q}
              // Tocar no escolhido tira o "quando" (sem prazo e sem repetição, volta para a Caixa).
              onClick={() => aoEditar({ quando: tarefa.quando === q ? null : q })}
            >
              {NOMES_QUANDO[q]}
            </button>
          ))}
        </div>
      </fieldset>

      <dl className="campos">
        <div className="campo">
          <dt>Repete</dt>
          <dd>{descreverRepeticao(tarefa)}</dd>
        </div>
        <div className="campo">
          <dt>
            <label htmlFor="detalhe-prazo">Prazo</label>
          </dt>
          <dd className="campo-prazo">
            <input
              id="detalhe-prazo"
              type="date"
              value={prazo}
              onChange={(e) => setPrazo(e.target.value)}
              onBlur={salvarPrazo}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            />
            {tarefa.prazo && (
              <>
                <span className={descreverPrazo(tarefa.prazo, hoje).vencido ? "prazo prazo-atraso" : "prazo"}>
                  {descreverPrazo(tarefa.prazo, hoje).longo}
                </span>
                <button type="button" className="botao-texto" onClick={() => aoEditar({ prazo: null })}>
                  Tirar prazo
                </button>
              </>
            )}
          </dd>
        </div>
        <div className="campo">
          <dt>Área</dt>
          <dd>
            <SeletorArea
              areas={dados.areas}
              valor={tarefa.areaId}
              aoTrocar={(areaId) => aoEditar({ areaId })}
              className="seletor-area-largo"
            />
          </dd>
        </div>
        <div className="campo">
          <dt>
            <label htmlFor="detalhe-notas">Notas</label>
          </dt>
          <dd>
            <textarea
              id="detalhe-notas"
              rows={3}
              value={notas}
              placeholder="Detalhes, links, o que lembrar…"
              onChange={(e) => setNotas(e.target.value)}
              onBlur={() => notas !== (tarefa.notas ?? "") && aoEditar({ notas })}
            />
          </dd>
        </div>
      </dl>

      <div className="detalhe-acoes">
        <button
          type="button"
          className="botao botao-contorno"
          onClick={() => (confirmarApagar ? aoApagar() : setConfirmarApagar(true))}
        >
          {confirmarApagar ? "Toque de novo para apagar" : "Apagar"}
        </button>
        <button type="button" className="botao botao-principal" onClick={aoConcluir}>
          Concluir
        </button>
      </div>
    </article>
  );
}
