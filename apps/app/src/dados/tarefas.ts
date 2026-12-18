// Operações de tarefa (T2.1): leem o estado atual, aplicam a regra do domínio e gravam pela
// camada de operações (`escrita.ts`). Nada grava se a regra disser que não há o que mudar.

import {
  adiamento,
  apagamento,
  type CamposTarefa,
  chaveEntre,
  conclusaoAvulsa,
  conclusaoDataFixa,
  type DataLocal,
  dataLocalDe,
  desfazerConclusaoAvulsa,
  desfazerOcorrencia,
  type EdicaoTarefa,
  ErroDominio,
  type EscritaAvulsa,
  edicao,
  idDaOcorrenciaUnica,
  modoDeConclusao,
  notaDaConclusao,
  novaConclusao,
  novaTarefa,
  partesDaQuebra,
  type Quando,
  type Tarefa,
} from "@prancheta/dominio";
import { criar, type Escrita, escrever, gravarJuntas } from "./escrita";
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

/** As escritas da avulsa (tarefa e ocorrência `unica`), numa transação só. */
function gravarAvulsa(tarefaId: string, r: EscritaAvulsa): Promise<void> {
  const escritas: Escrita[] = [];
  if (r.tarefa) escritas.push({ tipo: "alterar", entidade: "tarefa", id: tarefaId, campos: r.tarefa });
  if (r.ocorrencia) {
    const { id, campos } = r.ocorrencia.escrita;
    escritas.push({ tipo: r.ocorrencia.criar ? "criar" : "alterar", entidade: "ocorrencia", id, campos });
  }
  return gravarJuntas(escritas);
}

/**
 * Conclui a tarefa e devolve o ID da ocorrência da conclusão, para o "Desfazer" e o "+ nota"
 * (ou `null` se não havia o que concluir). Toda conclusão gera uma ocorrência (T2.13, §3.8).
 * - Após conclusão (T2.6) e frequência (T2.7): ocorrência nova com o dia em que foi feita
 *   (`feitaEm`, hoje se não vier).
 * - Data fixa (T2.8): conclui a ocorrência atual, ou adianta a próxima se a atual já foi feita.
 * - Avulsa: marca a tarefa e conclui a ocorrência `unica`, juntas.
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
      const unicaId = idDaOcorrenciaUnica(id);
      const r = conclusaoAvulsa(tarefa, await lerOcorrencia(unicaId), agora);
      await gravarAvulsa(id, r);
      return r.tarefa || r.ocorrencia ? unicaId : null;
    }
  }
}

/**
 * Desfaz a conclusão: a ocorrência devolvida por `concluirTarefa`. Na avulsa (ou sem ocorrência),
 * limpa a marca da tarefa e a da ocorrência `unica`; a nota fica, para voltar se concluir de novo.
 */
export async function desfazerConclusao(id: string, ocorrenciaId?: string | null): Promise<void> {
  const unicaId = idDaOcorrenciaUnica(id);
  if (!ocorrenciaId || ocorrenciaId === unicaId) {
    const tarefa = await lerExistente(id);
    return gravarAvulsa(id, desfazerConclusaoAvulsa(tarefa, await lerOcorrencia(unicaId)));
  }
  const [tarefa, ocorrencia] = await Promise.all([lerExistente(id), lerOcorrencia(ocorrenciaId)]);
  if (!ocorrencia || ocorrencia.tarefaId !== id) throw new ErroDominio("Essa conclusão não existe mais.");
  const campos = desfazerOcorrencia(tarefa, ocorrencia, Date.now());
  if (campos) await escrever("ocorrencia", ocorrenciaId, campos);
}

/** Escreve, troca ou limpa (texto vazio) a nota de uma conclusão (T2.13). */
export async function escreverNotaDaConclusao(ocorrenciaId: string, texto: string): Promise<void> {
  const ocorrencia = await lerOcorrencia(ocorrenciaId);
  if (!ocorrencia) throw new ErroDominio("Essa conclusão não existe mais.");
  const campos = notaDaConclusao(ocorrencia, texto);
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
