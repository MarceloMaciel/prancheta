// Casca do app: navegação (abas no celular, barra lateral no desktop), filtro de área, barra de
// captura, detalhe e avisos. Hoje, Agenda e Caderno entram nas próximas sprints (docs/telas.md).

import {
  areaDeExibicao,
  type DataLocal,
  dataLocalDe,
  descreverPrazo,
  type EdicaoTarefa,
  passaNoFiltro,
  type Quando,
  type Tarefa,
} from "@prancheta/dominio";
import { type ReactElement, useCallback, useState } from "react";
import { Aviso } from "./componentes/Aviso";
import { type AcaoAviso, criarControleDeAvisos, type DadosAviso } from "./componentes/avisos";
import { BarraCaptura } from "./componentes/BarraCaptura";
import { FiltroArea } from "./componentes/FiltroArea";
import { IconeAjustes, IconeEntrada, IconeTarefas } from "./componentes/Icones";
import { arquivarArea, criarArea, desarquivarArea, editarArea, trocarAreaPadrao } from "./dados/areas";
import {
  adiarTarefa,
  apagarTarefa,
  concluirTarefa,
  criarTarefa,
  desfazerConclusao,
  editarTarefa,
  escreverNotaDaConclusao,
  porTag,
  quebrarTarefa,
  tirarTag,
} from "./dados/tarefas";
import { criarUmaPorVez } from "./dados/uma-por-vez";
import { useDados } from "./dados/useDados";
import { Ajustes } from "./telas/Ajustes";
import { CaixaDeEntrada } from "./telas/CaixaDeEntrada";
import { Detalhe } from "./telas/Detalhe";
import { EditarArea } from "./telas/EditarArea";
import { Tarefas } from "./telas/Tarefas";
import { NOMES_QUANDO, plural, textoDepoisDeConcluir } from "./telas/textos";

type Tela = "entrada" | "tarefas" | "ajustes";

const DESTINOS: { id: Tela; nome: string; curto: string; Icone: () => ReactElement }[] = [
  { id: "entrada", nome: "Caixa de entrada", curto: "Entrada", Icone: IconeEntrada },
  { id: "tarefas", nome: "Tarefas", curto: "Tarefas", Icone: IconeTarefas },
];

export function App() {
  const { dados, erro, limparErro, agir, trocarFiltro } = useDados();
  const [tela, setTela] = useState<Tela>("tarefas");
  const [detalheId, setDetalheId] = useState<string | null>(null);
  /** Conclusão cuja nota o detalhe mostra; `null`: a última. */
  const [conclusaoAberta, setConclusaoAberta] = useState<string | null>(null);
  const abrirDetalhe = (id: string, conclusaoId: string | null = null) => {
    setDetalheId(id);
    setConclusaoAberta(conclusaoId);
  };
  const [areaEditando, setAreaEditando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<DadosAviso>();
  const [avisos] = useState(() => criarControleDeAvisos(setAviso));
  const [umaPorVez] = useState(criarUmaPorVez);
  const fecharAviso = useCallback(() => avisos.trocar(undefined), [avisos]);
  const avisar = (texto: string, ...acoes: AcaoAviso[]) => avisos.trocar({ id: Date.now(), texto, acoes });

  if (!dados) {
    return (
      <main className="carregando">{erro ? <p role="alert">{erro}</p> : <p>Abrindo a Prancheta…</p>}</main>
    );
  }

  const irPara = (destino: Tela) => {
    setTela(destino);
    setDetalheId(null);
    setAreaEditando(null);
  };

  const editar = (id: string, mudancas: EdicaoTarefa) => void agir(() => editarTarefa(id, mudancas));

  const concluir = async (tarefa: Tarefa, feitaEm?: DataLocal) => {
    const hoje = dataLocalDe(Date.now());
    // Calculado antes de gravar: depois, `dados` (deste desenho) já estaria desatualizado.
    const depois = textoDepoisDeConcluir(
      tarefa,
      dados.ocorrencias.get(tarefa.id) ?? [],
      feitaEm ?? hoje,
      hoje,
    );
    // `agir` só termina depois de recarregar a lista: até lá, um segundo toque não conta.
    const feita = await umaPorVez(tarefa.id, () => agir(() => concluirTarefa(tarefa.id, feitaEm)));
    if (!feita) return;
    if (detalheId === tarefa.id) setDetalheId(null);
    const ocorrenciaId = feita.valor;
    // A avulsa concluída de novo reaproveita a ocorrência, com a nota que já tinha (T2.13).
    const notaAntes = dados.ocorrencias.get(tarefa.id)?.find((o) => o.id === ocorrenciaId)?.nota ?? "";
    const desfazer: AcaoAviso = {
      rotulo: "Desfazer",
      fazer: () => void agir(() => desfazerConclusao(tarefa.id, ocorrenciaId)),
    };
    const avisarConclusao = (nota: string) =>
      avisos.trocar({
        id: Date.now(),
        texto: `Concluída: ${tarefa.titulo}${depois ? `. ${depois}` : ""}`,
        acoes: [desfazer],
        nota: ocorrenciaId
          ? {
              inicial: nota,
              gravar: async (texto) =>
                (await agir(() => escreverNotaDaConclusao(ocorrenciaId, texto))) !== undefined,
              aoGuardar: (texto) => {
                const ver = { rotulo: "Ver", fazer: () => abrirDetalhe(tarefa.id, ocorrenciaId) };
                // O "Desfazer" continua: na recorrente, o aviso é o único lugar para desfazer.
                if (texto.trim()) avisar("Nota guardada", ver, desfazer);
                else avisarConclusao("");
              },
            }
          : undefined,
      });
    avisarConclusao(notaAntes);
  };

  const criar = async (titulo: string, areaId: string): Promise<boolean> => {
    const criada = await agir(() => criarTarefa(titulo, { areaId }));
    if (!criada) return false;
    const id = criada.valor;
    const abrir = { rotulo: "Ver", fazer: () => abrirDetalhe(id) };
    // O filtro não decide a área do item novo; se ele esconder a área, avisa (§3.5).
    if (!passaNoFiltro(areaId, dados.filtro, dados.areas, dados.areaPadraoId)) {
      const area = areaDeExibicao(areaId, dados.areas, dados.areaPadraoId);
      avisar(`Salvo em ${area?.nome ?? "outra área"}`, abrir);
    } else if (tela !== "entrada") {
      avisar("Guardado na Caixa de entrada", { rotulo: "Ver", fazer: () => irPara("entrada") });
    }
    return true;
  };

  const organizar = (id: string, quando: Quando) => {
    void agir(() => editarTarefa(id, { quando })).then(
      (ok) => ok && avisar(`Movida para ${NOMES_QUANDO[quando]}`),
    );
  };

  // T2.9: adiar some com a tarefa até o dia em que ela volta; por isso o detalhe fecha.
  const adiar = async (tarefa: Tarefa) => {
    const adiada = await agir(() => adiarTarefa(tarefa.id));
    if (!adiada) return;
    setDetalheId(null);
    avisar(`Adiada: ${tarefa.titulo}. Volta ${descreverPrazo(adiada.valor, dataLocalDe(Date.now())).curto}.`);
  };

  const quebrar = async (tarefa: Tarefa, texto: string): Promise<boolean> => {
    const quebrada = await agir(() => quebrarTarefa(tarefa.id, texto));
    if (!quebrada) return false;
    setDetalheId(null);
    avisar(`${tarefa.titulo}: ${plural(quebrada.valor, "parte criada", "partes criadas")}`);
    return true;
  };

  const tarefaAberta = detalheId ? dados.tarefas.find((t) => t.id === detalheId) : undefined;
  const areaAberta = areaEditando ? dados.areas.find((a) => a.id === areaEditando) : undefined;
  const emAjustes = tela === "ajustes";

  let conteudo: ReactElement;
  if (emAjustes && areaAberta) {
    conteudo = (
      <EditarArea
        area={areaAberta}
        ehPadrao={areaAberta.id === dados.areaPadraoId}
        aoVoltar={() => setAreaEditando(null)}
        aoEditar={(m) => void agir(() => editarArea(areaAberta.id, m))}
        aoArquivar={() =>
          void agir(() => arquivarArea(areaAberta.id)).then(
            (ok) => ok && avisar(`${areaAberta.nome} arquivada`),
          )
        }
        aoDesarquivar={() => void agir(() => desarquivarArea(areaAberta.id))}
      />
    );
  } else if (emAjustes) {
    conteudo = (
      <Ajustes
        dados={dados}
        aoVoltar={() => irPara("tarefas")}
        aoEditarArea={setAreaEditando}
        aoCriarArea={async (nome, cor) => (await agir(() => criarArea(nome, cor))) !== undefined}
        aoDesarquivar={(id) => void agir(() => desarquivarArea(id))}
        aoTrocarPadrao={(id) => void agir(() => trocarAreaPadrao(id))}
      />
    );
  } else if (tela === "entrada") {
    conteudo = <CaixaDeEntrada dados={dados} aoAbrir={(id) => abrirDetalhe(id)} aoOrganizar={organizar} />;
  } else {
    conteudo = (
      <Tarefas
        dados={dados}
        aoConcluir={(t) => void concluir(t)}
        aoAbrir={(id) => abrirDetalhe(id)}
        aoEditar={(id, m) => agir(() => editarTarefa(id, m))}
      />
    );
  }

  return (
    <div className={`casca ${tarefaAberta ? "com-detalhe" : ""}`}>
      <nav className="navegacao" aria-label="Principal">
        <ul className="navegacao-destinos">
          {DESTINOS.map(({ id, nome, curto, Icone }) => (
            <li key={id}>
              <button
                type="button"
                className="destino"
                aria-current={tela === id ? "page" : undefined}
                onClick={() => irPara(id)}
              >
                <span className="destino-icone">
                  <Icone />
                </span>
                <span className="destino-nome-longo">{nome}</span>
                <span className="destino-nome-curto">{curto}</span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="destino destino-ajustes"
          aria-current={emAjustes ? "page" : undefined}
          onClick={() => irPara("ajustes")}
        >
          <span className="destino-icone">
            <IconeAjustes />
          </span>
          <span className="destino-nome-longo">Ajustes</span>
        </button>
      </nav>

      <main className="principal">
        <div className="principal-rolagem">
          {!emAjustes && (
            <div className="topo">
              <FiltroArea areas={dados.areas} filtro={dados.filtro} aoTrocar={(f) => void trocarFiltro(f)} />
              {/* No celular, Ajustes fica no topo (no Hoje, quando ele chegar; docs/telas.md). */}
              <button
                type="button"
                className="botao-icone topo-ajustes"
                aria-label="Ajustes"
                onClick={() => irPara("ajustes")}
              >
                <IconeAjustes />
              </button>
            </div>
          )}
          {erro && (
            <div className="erro" role="alert">
              <span>{erro}</span>
              <button type="button" className="botao-texto" onClick={limparErro}>
                Fechar
              </button>
            </div>
          )}
          {conteudo}
        </div>
        {!emAjustes && <BarraCaptura areas={dados.areas} areaPadraoId={dados.areaPadraoId} aoCriar={criar} />}
      </main>

      {tarefaAberta && (
        <aside className="painel-detalhe" aria-label="Detalhe da tarefa">
          <Detalhe
            key={tarefaAberta.id}
            tarefa={tarefaAberta}
            conclusaoId={conclusaoAberta}
            dados={dados}
            aoFechar={() => setDetalheId(null)}
            aoEditar={(m) => editar(tarefaAberta.id, m)}
            aoConcluir={(feitaEm) => void concluir(tarefaAberta, feitaEm)}
            aoReabrir={() => void agir(() => desfazerConclusao(tarefaAberta.id))}
            aoEscreverNota={(ocorrenciaId, texto) =>
              void agir(() => escreverNotaDaConclusao(ocorrenciaId, texto))
            }
            aoPorTag={(texto) => void agir(() => porTag(tarefaAberta.id, texto))}
            aoTirarTag={(tag) => void agir(() => tirarTag(tarefaAberta.id, tag))}
            aoAdiar={() => void adiar(tarefaAberta)}
            aoQuebrar={(texto) => quebrar(tarefaAberta, texto)}
            aoApagar={() =>
              void agir(() => apagarTarefa(tarefaAberta.id)).then((ok) => {
                if (!ok) return;
                setDetalheId(null);
                avisar(`Apagada: ${tarefaAberta.titulo}`);
              })
            }
          />
        </aside>
      )}

      <Aviso
        aviso={aviso}
        aoFechar={fecharAviso}
        aoRascunhar={avisos.rascunhar}
        aoGuardar={(texto) => void avisos.guardar(texto)}
      />
    </div>
  );
}
