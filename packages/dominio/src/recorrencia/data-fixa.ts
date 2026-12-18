// Próxima data de uma recorrência `data_fixa` (T2.5): subconjunto próprio de RRULE, sem
// dependência nova (arquitetura §13). Tudo em datas locais, sem hora: "dia 10" é dia 10 no fuso
// do aparelho, com ou sem horário de verão.

import { type DataLocal, diaDaSemana, diaNoMes, diasNoMes, partesDaData, somarDias } from "./data-local";
import type { RecorrenciaDataFixa, RegraDataFixa } from "./formato";

/** Primeira data da regra em `desde` ou depois, sem olhar início nem término. */
function proximaPelaRegra(regra: RegraDataFixa, desde: DataLocal): DataLocal {
  switch (regra.freq) {
    case "diaria":
      return desde;
    case "semanal": {
      const hoje = diaDaSemana(desde);
      const dia = regra.dias.find((d) => d >= hoje) ?? (regra.dias[0] as number);
      return somarDias(desde, (dia - hoje + 7) % 7);
    }
    case "mensal": {
      let { ano, mes } = partesDaData(desde);
      for (;;) {
        const dia = regra.dia === "ultimo" ? diasNoMes(ano, mes) : regra.dia;
        const candidata = diaNoMes(ano, mes, dia);
        if (candidata >= desde) return candidata;
        mes += 1;
        if (mes > 12) {
          mes = 1;
          ano += 1;
        }
      }
    }
    case "anual": {
      const { ano } = partesDaData(desde);
      const candidata = diaNoMes(ano, regra.mes, regra.dia);
      return candidata >= desde ? candidata : diaNoMes(ano + 1, regra.mes, regra.dia);
    }
  }
}

/** Última data permitida pelo término, ou `null` se não termina. */
function ultimaData(rec: RecorrenciaDataFixa): DataLocal | null {
  if (!rec.termino) return null;
  if ("ate" in rec.termino) return rec.termino.ate;
  let data = proximaPelaRegra(rec.regra, rec.inicio);
  for (let i = 1; i < rec.termino.vezes; i++) data = proximaPelaRegra(rec.regra, somarDias(data, 1));
  return data;
}

/**
 * Primeira ocorrência em `desde` ou depois (inclusive), respeitando o início e o término.
 * `null` quando a recorrência já terminou.
 */
export function proximaDataFixa(rec: RecorrenciaDataFixa, desde: DataLocal): DataLocal | null {
  const proxima = proximaPelaRegra(rec.regra, desde > rec.inicio ? desde : rec.inicio);
  const ultima = ultimaData(rec);
  return ultima !== null && proxima > ultima ? null : proxima;
}
