// Operações de tarefa (T2.1): leem o estado atual, aplicam a regra do domínio e gravam pela
// camada de operações (`escrita.ts`). Nada grava se a regra disser que não há o que mudar.

import {
  apagamento,
  type CamposTarefa,
  desfazerConclusao as camposDesfazerConclusao,
  chaveEntre,
  conclusao,
  type EdicaoTarefa,
  ErroDominio,
  edicao,
  novaTarefa,
  type Tarefa,
} from "@prancheta/dominio";
import { criar, escrever } from "./escrita";
import { lerAreaPadrao, lerTarefa, ultimaOrdemDeTarefa } from "./leitura";

export interface OpcoesNovaTarefa {
  /** Sem área, a tarefa nasce na área padrão (§3.5). */
  areaId?: string;
  notas?: string | null;
}

/** Cria a tarefa no fim da lista. Devolve o ID. */
export async function criarTarefa(titulo: string, opcoes: OpcoesNovaTarefa = {}): Promise<string> {
  const areaId = opcoes.areaId ?? (await lerAreaPadrao());
  const ordem = chaveEntre(await ultimaOrdemDeTarefa(), null);
  return criar("tarefa", novaTarefa({ titulo, areaId, ordem, notas: opcoes.notas }));
}

async function aplicar(id: string, regra: (tarefa: Tarefa) => CamposTarefa | null): Promise<void> {
  const tarefa = await lerTarefa(id);
  if (!tarefa) throw new ErroDominio("Essa tarefa não existe mais.");
  const campos = regra(tarefa);
  if (campos) await escrever("tarefa", id, campos);
}

export function editarTarefa(id: string, mudancas: EdicaoTarefa): Promise<void> {
  return aplicar(id, (t) => edicao(t, mudancas));
}

export function concluirTarefa(id: string): Promise<void> {
  return aplicar(id, (t) => conclusao(t, Date.now()));
}

export function desfazerConclusao(id: string): Promise<void> {
  return aplicar(id, camposDesfazerConclusao);
}

export function apagarTarefa(id: string): Promise<void> {
  return aplicar(id, (t) => apagamento(t, Date.now()));
}
