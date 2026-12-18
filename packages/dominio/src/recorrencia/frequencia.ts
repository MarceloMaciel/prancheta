// Recorrência por `frequencia` (T2.7): meta por período ("louça 5x/semana"). Cada conclusão é
// uma ocorrência com o dia em que foi feita; o progresso conta as do período na leitura, então
// virar a semana zera a conta sozinho e nada fica acumulado (invariante 6).
//
// A semana começa na segunda, fixo no MVP (ISO 8601).

import { type DataLocal, diaDaSemana, diasNoMes, montarData, partesDaData, somarDias } from "./data-local";
import type { PeriodoFrequencia, RecorrenciaFrequencia } from "./formato";

/** Primeiro e último dia (inclusive) do período que contém a data. */
export function periodoDe(
  data: DataLocal,
  periodo: PeriodoFrequencia,
): { inicio: DataLocal; fim: DataLocal } {
  if (periodo === "semana") {
    const inicio = somarDias(data, 1 - diaDaSemana(data));
    return { inicio, fim: somarDias(inicio, 6) };
  }
  const { ano, mes } = partesDaData(data);
  return { inicio: montarData(ano, mes, 1), fim: montarData(ano, mes, diasNoMes(ano, mes)) };
}

export interface Progresso {
  feitas: number;
  meta: number;
}

/**
 * Progresso do período de `hoje` ("3/5"), a partir dos dias das conclusões (não apagadas).
 * Passar da meta conta normalmente (6/5): o que foi feito nunca some.
 */
export function progressoFrequencia(
  rec: RecorrenciaFrequencia,
  diasFeitos: readonly DataLocal[],
  hoje: DataLocal,
): Progresso {
  const { inicio, fim } = periodoDe(hoje, rec.periodo);
  const feitas = diasFeitos.filter((d) => d >= inicio && d <= fim).length;
  return { feitas, meta: rec.meta };
}
