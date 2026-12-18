// Operações de tarefa (T2.1): leem o estado atual, aplicam a regra do domínio e gravam pela
// camada de operações (`escrita.ts`). Nada grava se a regra disser que não há o que mudar.

import {
  apagamento,
  type CamposTarefa,
  desfazerConclusao as camposDesfazerConclusao,
  chaveEntre,
  concluiPorOcorrencia,
  conclusao,
  type DataLocal,
  dataLocalDe,
  desfazerOcorrencia,
  type EdicaoTarefa,
  ErroDominio,
  edicao,
  novaConclusao,
  novaTarefa,
  type Tarefa,
} from "@prancheta/dominio";
import { criar, escrever } from "./escrita";
import { lerAreaPadrao, lerOcorrencia, lerTarefa, ultimaOrdemDeTarefa } from "./leitura";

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
  const tarefa = await lerExistente(id);
  const campos = regra(tarefa);
  if (campos) await escrever("tarefa", id, campos);
}

export function editarTarefa(id: string, mudancas: EdicaoTarefa): Promise<void> {
  return aplicar(id, (t) => edicao(t, mudancas));
}

async function lerExistente(id: string): Promise<Tarefa> {
  const tarefa = await lerTarefa(id);
  if (!tarefa) throw new ErroDominio("Essa tarefa não existe mais.");
  return tarefa;
}

/**
 * Conclui a tarefa. Na recorrência após conclusão (T2.6) e por frequência (T2.7), grava uma
 * ocorrência com o dia em que foi feita (`feitaEm`, hoje se não vier) e devolve o ID dela, para
 * o "Desfazer". Nas outras, marca a tarefa e devolve `null`.
 */
export async function concluirTarefa(id: string, feitaEm?: DataLocal): Promise<string | null> {
  const tarefa = await lerExistente(id);
  const agora = Date.now();
  if (concluiPorOcorrencia(tarefa)) {
    const hoje = dataLocalDe(agora);
    return criar("ocorrencia", novaConclusao(tarefa, { feitaEm: feitaEm ?? hoje, hoje, agora }));
  }
  const campos = conclusao(tarefa, agora);
  if (campos) await escrever("tarefa", id, campos);
  return null;
}

/** Desfaz a conclusão: a ocorrência devolvida por `concluirTarefa`, ou a marca da tarefa. */
export async function desfazerConclusao(id: string, ocorrenciaId?: string | null): Promise<void> {
  if (!ocorrenciaId) return aplicar(id, camposDesfazerConclusao);
  const ocorrencia = await lerOcorrencia(ocorrenciaId);
  if (!ocorrencia || ocorrencia.tarefaId !== id) throw new ErroDominio("Essa conclusão não existe mais.");
  const campos = desfazerOcorrencia(ocorrencia, Date.now());
  if (campos) await escrever("ocorrencia", ocorrenciaId, campos);
}

export function apagarTarefa(id: string): Promise<void> {
  return aplicar(id, (t) => apagamento(t, Date.now()));
}
