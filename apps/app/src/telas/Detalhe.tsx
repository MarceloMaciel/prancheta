// Detalhe da tarefa (T2.1, T2.3–T2.10, T2.12, T2.13): título, quando, repetição, prazo, área, tags,
// notas e a nota da última conclusão.
// Cada campo grava ao sair dele (ou na hora, nos botões); não há botão "Salvar", a não ser no
// editor Repetir, que monta a repetição inteira antes de gravar.

import {
  conclusaoNoDetalhe,
  type DataLocal,
  dataLocalDe,
  descreverPrazo,
  descreverRecorrencia,
  type EdicaoTarefa,
  modoDeConclusao,
  podeAdiar,
  QUANDO,
  type Recorrencia,
  recorrenciaDaTarefa,
  situacaoDaRecorrencia,
  somarDias,
  sugerirAoAdiar,
  TAMANHO_MAXIMO_NOTA,
  TAMANHO_MAXIMO_TAG,
  type Tarefa,
  voltaEm,
} from "@prancheta/dominio";
import { useEffect, useState } from "react";
import { EditorRepeticao } from "../componentes/EditorRepeticao";
import { IconeVoltar } from "../componentes/Icones";
import { SeletorArea } from "../componentes/SeletorArea";
import { SugestaoAdiamento } from "../componentes/SugestaoAdiamento";
import type { Dados } from "../dados/useDados";
import { NOMES_QUANDO, rotuloDaNota, textoDaSituacao } from "./textos";

interface Props {
  tarefa: Tarefa;
  /** Conclusão cuja nota mostrar (o "Ver" de "Nota guardada"); `null`: a última. */
  conclusaoId: string | null;
  dados: Dados;
  aoFechar: () => void;
  aoEditar: (mudancas: EdicaoTarefa) => void;
  /** Sem data: hoje. Com data: "fiz ontem" (só nas que se concluem por ocorrência nova). */
  aoConcluir: (feitaEm?: DataLocal) => void;
  /** Desfaz a conclusão de uma avulsa concluída (T2.13). */
  aoReabrir: () => void;
  /** Escreve a nota de uma conclusão (T2.13); texto vazio limpa. */
  aoEscreverNota: (ocorrenciaId: string, texto: string) => void;
  aoPorTag: (texto: string) => void;
  aoTirarTag: (tag: string) => void;
  aoApagar: () => void;
  aoAdiar: () => void;
  /** Resolve `true` se quebrou (e então o detalhe fecha). */
  aoQuebrar: (texto: string) => Promise<boolean>;
}

function descreverRepeticao(tarefa: Tarefa): string {
  const rec = recorrenciaDaTarefa(tarefa);
  if (!rec) return tarefa.recorrencia ? "Repete (formato desconhecido)" : "Não repete";
  return descreverRecorrencia(rec);
}

export function Detalhe(props: Props) {
  const { tarefa, dados, aoFechar, aoEditar, aoConcluir, aoApagar } = props;
  const [titulo, setTitulo] = useState(tarefa.titulo);
  const [notas, setNotas] = useState(tarefa.notas ?? "");
  // O campo de data muda a cada dígito do ano (0002, 0020, 0202, 2027): só grava ao sair dele.
  const [prazo, setPrazo] = useState(tarefa.prazo ?? "");
  const [novaTag, setNovaTag] = useState("");
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const [editandoRepeticao, setEditandoRepeticao] = useState(false);
  const [sugerindo, setSugerindo] = useState(false);
  // "Fiz em outro dia" (T2.6): a data começa em ontem, o caso mais comum.
  const [outroDia, setOutroDia] = useState<DataLocal | null>(null);
  const hoje = dataLocalDe(Date.now());
  const rec = recorrenciaDaTarefa(tarefa);
  const ocorrencias = dados.ocorrencias.get(tarefa.id) ?? [];
  const situacao = situacaoDaRecorrencia(tarefa, ocorrencias, hoje);
  const conclusao = conclusaoNoDetalhe(tarefa, ocorrencias, props.conclusaoId);
  const [notaConclusao, setNotaConclusao] = useState(conclusao?.nota ?? "");
  // A avulsa concluída continua abrindo no detalhe (pelo "Ver" do aviso da nota), para reabrir.
  // Vale a marca, seja qual for a repetição: uma tarefa marcada não aparece nas listas, e só
  // "Reabrir" limpa a marca. Por isso a repetição não muda enquanto ela está concluída.
  const concluida = tarefa.concluidaEm !== null;
  const concluiEmOutroDia = modoDeConclusao(tarefa) === "nova_ocorrencia";
  const adiavel = podeAdiar(tarefa) && !concluida;
  const rotuloAdiar =
    tarefa.quando === "semana"
      ? "Adiar para a próxima semana"
      : `Adiar para ${descreverPrazo(voltaEm("hoje", hoje), hoje).curto}`;

  const adiar = () => (sugerirAoAdiar(tarefa) ? setSugerindo(true) : props.aoAdiar());
  const salvarRepeticao = (recorrencia: Recorrencia | null) => {
    setEditandoRepeticao(false);
    aoEditar({ recorrencia });
  };

  // Outra tarefa aberta, ou o valor gravado mudou: o campo mostra o que está no banco.
  useEffect(() => setTitulo(tarefa.titulo), [tarefa.titulo]);
  useEffect(() => setNotas(tarefa.notas ?? ""), [tarefa.notas]);
  useEffect(() => setPrazo(tarefa.prazo ?? ""), [tarefa.prazo]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: outra conclusão com a mesma nota também troca o campo
  useEffect(() => setNotaConclusao(conclusao?.nota ?? ""), [conclusao?.id, conclusao?.nota]);
  useEffect(() => {
    if (!confirmarApagar) return;
    const t = setTimeout(() => setConfirmarApagar(false), 4000);
    return () => clearTimeout(t);
  }, [confirmarApagar]);

  const salvarPrazo = () => {
    if (prazo !== (tarefa.prazo ?? "")) aoEditar({ prazo: prazo || null });
  };

  const porTag = () => {
    if (novaTag.trim() === "") return;
    props.aoPorTag(novaTag);
    setNovaTag("");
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
          <dd className="campo-repete">
            <span>{descreverRepeticao(tarefa)}</span>
            {situacao && <span className="dica">{textoDaSituacao(situacao, hoje)}</span>}
            {concluida && <span className="dica">Reabra a tarefa para mudar a repetição.</span>}
            {!editandoRepeticao && !concluida && (
              <button type="button" className="botao-texto" onClick={() => setEditandoRepeticao(true)}>
                {rec || tarefa.recorrencia ? "Mudar repetição" : "Repetir"}
              </button>
            )}
          </dd>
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
          <dt id="detalhe-tags">Tags</dt>
          <dd>
            <ul className="fichas" aria-labelledby="detalhe-tags">
              {tarefa.tags.map((tag) => (
                <li key={tag} className="chip">
                  #{tag}
                  <button
                    type="button"
                    className="botao-texto"
                    aria-label={`Tirar a tag ${tag}`}
                    onClick={() => props.aoTirarTag(tag)}
                  >
                    ×
                  </button>
                </li>
              ))}
              <li>
                <input
                  className="chip chip-novo"
                  aria-label="Nova tag"
                  placeholder="+ tag"
                  maxLength={TAMANHO_MAXIMO_TAG}
                  value={novaTag}
                  onChange={(e) => setNovaTag(e.target.value)}
                  onBlur={porTag}
                  onKeyDown={(e) => e.key === "Enter" && porTag()}
                />
              </li>
            </ul>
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
        {conclusao && (
          <div className="campo">
            <dt>
              <label htmlFor="detalhe-nota-conclusao">
                {rotuloDaNota(tarefa, conclusao, ocorrencias, hoje)}
              </label>
            </dt>
            <dd>
              <textarea
                id="detalhe-nota-conclusao"
                rows={2}
                maxLength={TAMANHO_MAXIMO_NOTA}
                value={notaConclusao}
                placeholder="Como foi? O que lembrar da próxima vez?"
                onChange={(e) => setNotaConclusao(e.target.value)}
                onBlur={() =>
                  notaConclusao !== (conclusao.nota ?? "") &&
                  props.aoEscreverNota(conclusao.id, notaConclusao)
                }
              />
            </dd>
          </div>
        )}
      </dl>

      {editandoRepeticao && !concluida && (
        <EditorRepeticao
          valor={rec}
          hoje={hoje}
          aoSalvar={salvarRepeticao}
          aoCancelar={() => setEditandoRepeticao(false)}
        />
      )}

      {sugerindo && (
        <SugestaoAdiamento
          titulo={tarefa.titulo}
          adiamentos={tarefa.adiamentos}
          rotuloAdiar={`Só ${rotuloAdiar.toLowerCase()}`}
          aoQuebrar={props.aoQuebrar}
          aoMoverAlgumDia={() => {
            setSugerindo(false);
            aoEditar({ quando: "algum_dia" });
          }}
          aoApagar={aoApagar}
          aoAdiar={() => {
            setSugerindo(false);
            props.aoAdiar();
          }}
          aoFechar={() => setSugerindo(false)}
        />
      )}

      {outroDia !== null && (
        <div className="cartao concluir-outro-dia">
          <label className="rotulo" htmlFor="detalhe-feita-em">
            Feita em
          </label>
          <input
            id="detalhe-feita-em"
            className="campo-texto"
            type="date"
            max={hoje}
            value={outroDia}
            onChange={(e) => setOutroDia(e.target.value)}
          />
          <p>A próxima conta a partir desse dia.</p>
          <div className="detalhe-acoes">
            <button type="button" className="botao botao-contorno" onClick={() => setOutroDia(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="botao botao-principal"
              disabled={!outroDia || outroDia > hoje}
              onClick={() => aoConcluir(outroDia)}
            >
              Concluir nesse dia
            </button>
          </div>
        </div>
      )}

      {(adiavel || concluiEmOutroDia) && outroDia === null && !sugerindo && !concluida && (
        <div className="detalhe-acoes-secundarias">
          {adiavel && (
            <button type="button" className="botao-texto" onClick={adiar}>
              {rotuloAdiar}
            </button>
          )}
          {concluiEmOutroDia && (
            <button type="button" className="botao-texto" onClick={() => setOutroDia(somarDias(hoje, -1))}>
              Fiz em outro dia
            </button>
          )}
        </div>
      )}

      <div className="detalhe-acoes">
        <button
          type="button"
          className="botao botao-contorno"
          onClick={() => (confirmarApagar ? aoApagar() : setConfirmarApagar(true))}
        >
          {confirmarApagar ? "Toque de novo para apagar" : "Apagar"}
        </button>
        {concluida ? (
          <button type="button" className="botao botao-principal" onClick={props.aoReabrir}>
            Reabrir
          </button>
        ) : (
          <button type="button" className="botao botao-principal" onClick={() => aoConcluir()}>
            Concluir
          </button>
        )}
      </div>
    </article>
  );
}
