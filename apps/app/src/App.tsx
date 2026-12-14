// Tela provisória da O2.0: confere que o app grava e lê pelo banco no desktop e no celular.
// Sai quando as telas de tarefas (T2.x) chegarem.

import type { Tarefa } from "@prancheta/dominio";
import { useCallback, useEffect, useState } from "react";
import { type InfoAparelho, infoDoAparelho } from "./dados/escrita";
import { listarTarefas } from "./dados/leitura";
import { apagarTarefa, concluirTarefa, criarTarefa, desfazerConclusao } from "./dados/tarefas";

export function App() {
  const [info, setInfo] = useState<InfoAparelho>();
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [erro, setErro] = useState("");

  const recarregar = useCallback(async () => {
    try {
      setTarefas(await listarTarefas());
      setInfo(await infoDoAparelho());
      setErro("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const acao = (fazer: () => Promise<unknown>) => async () => {
    try {
      await fazer();
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
      return;
    }
    await recarregar();
  };

  const gravarTeste = acao(() => criarTarefa(`Tarefa de teste ${tarefas.length + 1}`));

  return (
    <main className="app">
      <h1>Prancheta</h1>
      <p>Teste da camada de operações (O2.0). As telas chegam na sprint 2.</p>
      {erro && <p role="alert">Erro: {erro}</p>}
      <dl className="info">
        <dt>Aparelho</dt>
        <dd>{info?.aparelhoId ?? "…"}</dd>
        <dt>Último HLC</dt>
        <dd>{info ? (info.ultimoHlc ?? "nenhum") : "…"}</dd>
      </dl>
      <button type="button" onClick={gravarTeste}>
        Gravar tarefa de teste
      </button>
      <ul>
        {tarefas.map((t) => (
          <li key={t.id}>
            {t.concluidaEm === null ? t.titulo : <s>{t.titulo}</s>}{" "}
            <button
              type="button"
              onClick={acao(() => (t.concluidaEm === null ? concluirTarefa(t.id) : desfazerConclusao(t.id)))}
            >
              {t.concluidaEm === null ? "Concluir" : "Desfazer"}
            </button>{" "}
            <button type="button" onClick={acao(() => apagarTarefa(t.id))}>
              Apagar
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
