// Ocorrências em dia (T2.8): ao abrir o app e ao virar o dia, cada tarefa de data fixa fica só
// com a ocorrência atual; as anteriores não feitas são arquivadas em silêncio (invariante 6).
// A regra é `garantirOcorrenciaAtual`, do domínio; aqui só se lê e grava pela camada de operações.

import { dataLocalDe, garantirOcorrenciaAtual } from "@prancheta/dominio";
import { criar, escrever } from "./escrita";
import { listarOcorrenciasDeRecorrentes, listarTarefas } from "./leitura";

let emAndamento: Promise<void> | undefined;

async function rodar(): Promise<void> {
  const agora = Date.now();
  const hoje = dataLocalDe(agora);
  const [tarefas, porTarefa] = await Promise.all([
    listarTarefas(),
    listarOcorrenciasDeRecorrentes("data_fixa"),
  ]);
  for (const tarefa of tarefas) {
    const ajuste = garantirOcorrenciaAtual(tarefa, porTarefa.get(tarefa.id) ?? [], hoje, agora);
    for (const { id, campos } of ajuste.alterar) await escrever("ocorrencia", id, campos);
    if (ajuste.criar) await criar("ocorrencia", ajuste.criar.campos, ajuste.criar.id);
  }
}

/**
 * Deixa as ocorrências em dia. Uma rodada por vez: quem chama durante uma rodada espera a mesma,
 * para duas rodadas não tentarem criar a mesma ocorrência (mesmo ID) ao mesmo tempo.
 */
export function garantirOcorrencias(): Promise<void> {
  emAndamento ??= rodar().finally(() => {
    emAndamento = undefined;
  });
  return emAndamento;
}

/** Espera a rodada em andamento, se houver (antes de concluir uma tarefa de data fixa). */
export async function aguardarOcorrencias(): Promise<void> {
  await emAndamento?.catch(() => undefined);
}
