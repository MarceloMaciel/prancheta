// Estado da interface: tarefas, áreas, área padrão e filtro, lidos do banco. Toda ação grava pela
// camada de operações (dados/*.ts) e depois recarrega daqui; nada é mudado só na memória.

import {
  type Area,
  ErroDominio,
  type FiltroArea,
  filtroDeTexto,
  filtroEfetivo,
  type Ocorrencia,
  PREFERENCIA_FILTRO_AREA,
  type Tarefa,
} from "@prancheta/dominio";
import { useCallback, useEffect, useRef, useState } from "react";
import { gravarPreferenciaLocal } from "./escrita";
import {
  lerAreaPadrao,
  lerPreferenciaLocal,
  listarAreas,
  listarOcorrenciasDasTelas,
  listarTarefas,
} from "./leitura";
import { garantirOcorrencias } from "./ocorrencias";
import { acompanharViradaDoDia } from "./virada-do-dia";

export interface Dados {
  tarefas: Tarefa[];
  /** Por tarefa, em qualquer estado; sem as das avulsas concluídas há muito tempo (`listarOcorrenciasDasTelas`). */
  ocorrencias: Map<string, Ocorrencia[]>;
  /** Todas, arquivadas incluídas, na ordem. */
  areas: Area[];
  areaPadraoId: string;
  /** Já efetivo: área arquivada no filtro vira Tudo. */
  filtro: FiltroArea;
}

/** Mensagem para o usuário. Erro de regra (ErroDominio) já vem em pt-BR; o resto é genérico. */
export function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroDominio) return e.message;
  return `Algo deu errado: ${e instanceof Error ? e.message : String(e)}`;
}

export function useDados() {
  const [dados, setDados] = useState<Dados>();
  const [erro, setErro] = useState("");
  const montado = useRef(true);

  const recarregar = useCallback(async () => {
    const [tarefas, ocorrencias, areas, areaPadraoId, filtroTexto] = await Promise.all([
      listarTarefas(),
      listarOcorrenciasDasTelas(Date.now()),
      listarAreas(),
      lerAreaPadrao(),
      lerPreferenciaLocal(PREFERENCIA_FILTRO_AREA),
    ]);
    if (!montado.current) return;
    setDados({
      tarefas,
      ocorrencias,
      areas,
      areaPadraoId,
      filtro: filtroEfetivo(filtroDeTexto(filtroTexto), areas),
    });
  }, []);

  /** Roda a ação, mostra o erro se houver e recarrega. Devolve `{ valor }`, ou `undefined` se falhou. */
  const agir = useCallback(
    async <T>(fazer: () => Promise<T>): Promise<{ valor: T } | undefined> => {
      try {
        const valor = await fazer();
        setErro("");
        return { valor };
      } catch (e) {
        setErro(mensagemDeErro(e));
        return undefined;
      } finally {
        await recarregar().catch((e: unknown) => setErro(mensagemDeErro(e)));
      }
    },
    [recarregar],
  );

  const trocarFiltro = useCallback(
    (filtro: FiltroArea) =>
      agir(() =>
        gravarPreferenciaLocal(
          PREFERENCIA_FILTRO_AREA,
          JSON.stringify(filtro.tipo === "tudo" ? { tipo: "tudo" } : filtro),
        ),
      ),
    [agir],
  );

  // T2.8: ocorrências em dia ao abrir o app e ao virar o dia com ele aberto.
  useEffect(() => {
    montado.current = true;
    // Se a garantia falhar, a lista carrega mesmo assim e o erro aparece.
    const emDia = () =>
      garantirOcorrencias().then(
        () => recarregar().catch((e: unknown) => setErro(mensagemDeErro(e))),
        async (e: unknown) => {
          await recarregar().catch(() => undefined);
          setErro(mensagemDeErro(e));
        },
      );
    void emDia();
    const parar = acompanharViradaDoDia(() => void emDia());
    return () => {
      montado.current = false;
      parar();
    };
  }, [recarregar]);

  return { dados, erro, limparErro: () => setErro(""), agir, trocarFiltro };
}
