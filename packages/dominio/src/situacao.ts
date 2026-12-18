// O que a interface mostra de uma tarefa recorrente (T2.5–T2.7): a repetição em palavras e a
// situação de agora (próxima data, última vez, progresso do período). Tudo sai da leitura das
// ocorrências; nada aqui grava.

import { diasFeitos, idDaOcorrencia, type Ocorrencia, recorrenciaDaTarefa, ultimaVez } from "./ocorrencia";
import { DIAS_CURTOS, MESES } from "./prazo";
import {
  type DataLocal,
  dataFixaAnterior,
  type PeriodoFrequencia,
  type Progresso,
  partesDaData,
  progressoFrequencia,
  proximaAposConclusao,
  proximaDataFixa,
  type Recorrencia,
  type RecorrenciaDataFixa,
  somarDias,
  type UnidadeIntervalo,
} from "./recorrencia";
import type { Tarefa } from "./tarefa";

const UNIDADES: Record<UnidadeIntervalo, [string, string]> = {
  dia: ["dia", "dias"],
  semana: ["semana", "semanas"],
  mes: ["mês", "meses"],
};

function dataPorExtenso(data: DataLocal): string {
  const { ano, mes, dia } = partesDaData(data);
  return `${dia} de ${MESES[mes - 1]} de ${ano}`;
}

/** "seg, qua e sex" */
function juntar(itens: readonly string[]): string {
  return itens.length <= 1 ? (itens[0] ?? "") : `${itens.slice(0, -1).join(", ")} e ${itens.at(-1)}`;
}

function descreverDataFixa(rec: RecorrenciaDataFixa): string {
  const r = rec.regra;
  let texto: string;
  switch (r.freq) {
    case "diaria":
      texto = "Todo dia";
      break;
    case "semanal":
      texto =
        r.dias.length === 7
          ? "Todo dia"
          : `Toda semana: ${juntar(r.dias.map((d) => DIAS_CURTOS[d - 1] as string))}`;
      break;
    case "mensal":
      texto = r.dia === "ultimo" ? "Todo mês, no último dia" : `Todo mês, dia ${r.dia}`;
      break;
    case "anual":
      texto = `Todo ano, ${r.dia} de ${MESES[r.mes - 1]}`;
      break;
  }
  if (rec.termino) {
    texto +=
      "vezes" in rec.termino
        ? `, ${rec.termino.vezes} ${rec.termino.vezes === 1 ? "vez" : "vezes"}`
        : `, até ${dataPorExtenso(rec.termino.ate)}`;
  }
  return texto;
}

/** A repetição em palavras: "Todo mês, dia 10", "3 meses depois de concluir", "5x por semana". */
export function descreverRecorrencia(rec: Recorrencia): string {
  switch (rec.tipo) {
    case "data_fixa":
      return descreverDataFixa(rec);
    case "apos_conclusao": {
      const [um, varios] = UNIDADES[rec.unidade];
      return `${rec.intervalo} ${rec.intervalo === 1 ? um : varios} depois de concluir`;
    }
    case "frequencia":
      return `${rec.meta}x por ${rec.periodo === "semana" ? "semana" : "mês"}`;
  }
}

export type SituacaoRecorrencia =
  | {
      tipo: "data_fixa";
      /** Data da ocorrência atual (a mais recente até hoje); `null` antes da primeira. */
      atual: DataLocal | null;
      atualFeita: boolean;
      /** Data seguinte à atual; `null` se a repetição terminou. */
      proxima: DataLocal | null;
    }
  | { tipo: "apos_conclusao"; ultimaVez: DataLocal | null; proxima: DataLocal | null }
  | { tipo: "frequencia"; progresso: Progresso; periodo: PeriodoFrequencia };

/**
 * Situação de agora de uma tarefa recorrente, ou `null` se ela não repete (ou o formato é
 * desconhecido). `ocorrencias` são as da tarefa, em qualquer estado.
 */
export function situacaoDaRecorrencia(
  tarefa: Tarefa,
  ocorrencias: readonly Ocorrencia[],
  hoje: DataLocal,
): SituacaoRecorrencia | null {
  const rec = recorrenciaDaTarefa(tarefa);
  if (!rec) return null;
  switch (rec.tipo) {
    case "data_fixa": {
      const atual = dataFixaAnterior(rec, hoje);
      const idAtual = atual === null ? null : idDaOcorrencia(tarefa.id, atual);
      const atualFeita = ocorrencias.some(
        (o) => o.id === idAtual && o.concluidaEm !== null && o.apagadoEm === null,
      );
      const proxima = proximaDataFixa(rec, atual === null ? hoje : somarDias(atual, 1));
      return { tipo: "data_fixa", atual, atualFeita, proxima };
    }
    case "apos_conclusao": {
      const ultima = ultimaVez(ocorrencias);
      return { tipo: "apos_conclusao", ultimaVez: ultima, proxima: proximaAposConclusao(rec, ultima) };
    }
    case "frequencia":
      return {
        tipo: "frequencia",
        progresso: progressoFrequencia(rec, diasFeitos(ocorrencias), hoje),
        periodo: rec.periodo,
      };
  }
}
