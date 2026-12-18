// Operações de tarefa (T2.1): leem o estado atual, aplicam a regra do domínio e gravam pela
// camada de operações (`escrita.ts`). Nada grava se a regra disser que não há o que mudar.

import {
  adiamento,
  apagamento,
  type CamposTarefa,
  desfazerConclusao as camposDesfazerConclusao,
  chaveEntre,
  conclusao,
  conclusaoDataFixa,
  type DataLocal,
  dataLocalDe,
  desfazerOcorrencia,
  type EdicaoTarefa,
  ErroDominio,
  edicao,
  modoDeConclusao,
  novaConclusao,
  novaTarefa,
  partesDaQuebra,
  type Quando,
  type Tarefa,
} from "@prancheta/dominio";
import { criar, escrever } from "./escrita";
import {
  lerAreaPadrao,
  lerOcorrencia,
  lerTarefa,
  listarTodasOcorrencias,
  ultimaOrdemDeTarefa,
} from "./leitura";
import { aguardarOcorrencias } from "./ocorrencias";

export interface OpcoesNovaTarefa {
  /** Sem área, a tarefa nasce na área padrão (§3.5). */
  areaId?: string;
  notas?: string | null;
  quando?: Quando | null;
}

/** Cria a tarefa no fim da lista. Devolve o ID. */
export async function criarTarefa(titulo: string, opcoes: OpcoesNovaTarefa = {}): Promise<string> {
  const areaId = opcoes.areaId ?? (await lerAreaPadrao());
  const ordem = chaveEntre(await ultimaOrdemDeTarefa(), null);
  return criar("tarefa", novaTarefa({ titulo, areaId, ordem, notas: opcoes.notas, quando: opcoes.quando }));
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
 * Conclui a tarefa e devolve o ID da ocorrência gravada, para o "Desfazer" (ou `null` se a
 * conclusão marcou a própria tarefa, ou se não havia o que concluir).
 * - Após conclusão (T2.6) e frequência (T2.7): ocorrência nova com o dia em que foi feita
 *   (`feitaEm`, hoje se não vier).
 * - Data fixa (T2.8): conclui a ocorrência atual, ou adianta a próxima se a atual já foi feita.
 * - Avulsa: marca a tarefa.
 */
export async function concluirTarefa(id: string, feitaEm?: DataLocal): Promise<string | null> {
  const tarefa = await lerExistente(id);
  const agora = Date.now();
  const hoje = dataLocalDe(agora);
  switch (modoDeConclusao(tarefa)) {
    case "nova_ocorrencia":
      return criar("ocorrencia", novaConclusao(tarefa, { feitaEm: feitaEm ?? hoje, hoje, agora }));
    case "ocorrencia_da_data": {
      await aguardarOcorrencias();
      const resultado = conclusaoDataFixa(tarefa, await listarTodasOcorrencias(id), hoje, agora);
      if (!resultado) return null;
      const { id: ocorrenciaId, campos } = resultado.escrita;
      if (resultado.criar) await criar("ocorrencia", campos, ocorrenciaId);
      else await escrever("ocorrencia", ocorrenciaId, campos);
      return ocorrenciaId;
    }
    case "tarefa": {
      const campos = conclusao(tarefa, agora);
      if (campos) await escrever("tarefa", id, campos);
      return null;
    }
  }
}

/** Desfaz a conclusão: a ocorrência devolvida por `concluirTarefa`, ou a marca da tarefa. */
export async function desfazerConclusao(id: string, ocorrenciaId?: string | null): Promise<void> {
  if (!ocorrenciaId) return aplicar(id, camposDesfazerConclusao);
  const [tarefa, ocorrencia] = await Promise.all([lerExistente(id), lerOcorrencia(ocorrenciaId)]);
  if (!ocorrencia || ocorrencia.tarefaId !== id) throw new ErroDominio("Essa conclusão não existe mais.");
  const campos = desfazerOcorrencia(tarefa, ocorrencia, Date.now());
  if (campos) await escrever("ocorrencia", ocorrenciaId, campos);
}

export function apagarTarefa(id: string): Promise<void> {
  return aplicar(id, (t) => apagamento(t, Date.now()));
}

/**
 * Adia a tarefa (T2.9): some até amanhã (Hoje) ou até a próxima segunda (Esta semana) e conta um
 * adiamento. Devolve o dia em que ela volta.
 */
export async function adiarTarefa(id: string): Promise<DataLocal> {
  const campos = adiamento(await lerExistente(id), dataLocalDe(Date.now()));
  await escrever("tarefa", id, campos);
  return campos.adiada_ate as DataLocal;
}

/**
 * Quebra a tarefa em partes (T2.9): cria uma tarefa por linha, na mesma área e com o mesmo
 * "quando", e só depois apaga (logicamente) a original. Se algo falhar no meio, a original fica:
 * sobrar uma parte a mais é melhor que perder a tarefa. Devolve quantas partes foram criadas.
 */
export async function quebrarTarefa(id: string, texto: string): Promise<number> {
  const original = await lerExistente(id);
  const partes = partesDaQuebra(texto);
  for (const titulo of partes) {
    await criarTarefa(titulo, { areaId: original.areaId, quando: original.quando });
  }
  await apagarTarefa(id);
  return partes.length;
}
