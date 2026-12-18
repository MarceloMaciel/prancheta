// Próxima data de uma recorrência `apos_conclusao` (T2.6): a partir do dia em que foi feita da
// última vez. A conta é feita na leitura (§3.6): nenhuma ocorrência pendente é gravada, então
// desfazer a última conclusão volta a próxima data sozinho.

import { type DataLocal, diaNoMes, partesDaData, somarDias } from "./data-local";
import type { RecorrenciaAposConclusao, UnidadeIntervalo } from "./formato";

/** Meses mantêm o dia; se o mês de chegada for mais curto, o último dia (31/jan + 1 mês = 28/fev). */
export function somarIntervalo(data: DataLocal, quantidade: number, unidade: UnidadeIntervalo): DataLocal {
  switch (unidade) {
    case "dia":
      return somarDias(data, quantidade);
    case "semana":
      return somarDias(data, quantidade * 7);
    case "mes": {
      const { ano, mes, dia } = partesDaData(data);
      const total = ano * 12 + (mes - 1) + quantidade;
      return diaNoMes(Math.floor(total / 12), (total % 12) + 1, dia);
    }
  }
}

/**
 * Próxima data: última vez + intervalo. Sem nenhuma conclusão ainda, `null`: a tarefa está para
 * fazer desde já, e a tela mostra que não há "última vez".
 */
export function proximaAposConclusao(
  rec: RecorrenciaAposConclusao,
  ultimaVez: DataLocal | null,
): DataLocal | null {
  return ultimaVez === null ? null : somarIntervalo(ultimaVez, rec.intervalo, rec.unidade);
}
