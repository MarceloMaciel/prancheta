// Tela provisória da O2.0: confere que o app grava e lê pelo banco no desktop e no celular.
// Sai quando as telas de tarefas (T2.x) chegarem.

import { AREA_PESSOAL_ID, chaveEntre, ESPACO_PADRAO_ID } from "@prancheta/dominio";
import { useCallback, useEffect, useState } from "react";
import { apagar, criar, type InfoAparelho, infoDoAparelho } from "./dados/escrita";
import { listarTarefas, type TarefaResumo } from "./dados/leitura";

export function App() {
  const [info, setInfo] = useState<InfoAparelho>();
  const [tarefas, setTarefas] = useState<TarefaResumo[]>([]);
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

  const gravarTeste = acao(() =>
    criar("tarefa", {
      espaco_id: ESPACO_PADRAO_ID,
      area_id: AREA_PESSOAL_ID,
      titulo: `Tarefa de teste ${tarefas.length + 1}`,
      ordem: chaveEntre(tarefas.at(-1)?.ordem ?? null, null),
    }),
  );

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
            {t.titulo}{" "}
            <button type="button" onClick={acao(() => apagar("tarefa", t.id))}>
              Apagar
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
