// Prazo (T2.4): data sem hora, mostrada de forma relativa ("amanhã", "sexta").
// Prazo vencido é só informação: a interface usa `cor.atraso-suave`, nunca vermelho (invariante 6).

import { type DataLocal, diaDaSemana, diasEntre, partesDaData } from "./recorrencia";

const DIAS = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"] as const;
export const DIAS_CURTOS = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"] as const;
export const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

export interface PrazoDescrito {
  /** Para a lista: "hoje", "amanhã", "sexta", "10 de jan". */
  curto: string;
  /** Para o detalhe: "sex, 10 de janeiro" (com o ano, se não for o deste ano). */
  longo: string;
  /** Já passou (ontem ou antes). Hoje ainda não é vencido. */
  vencido: boolean;
}

export function descreverPrazo(prazo: DataLocal, hoje: DataLocal): PrazoDescrito {
  const { ano, mes, dia } = partesDaData(prazo);
  const diferenca = diasEntre(hoje, prazo);
  const semana = diaDaSemana(prazo) - 1;
  const nomeMes = MESES[mes - 1] as string;
  const outroAno = ano !== partesDaData(hoje).ano;

  let curto: string;
  if (diferenca === 0) curto = "hoje";
  else if (diferenca === 1) curto = "amanhã";
  else if (diferenca === -1) curto = "ontem";
  else if (diferenca > 1 && diferenca < 7) curto = DIAS[semana] as string;
  else curto = `${dia} de ${nomeMes.slice(0, 3)}${outroAno ? ` de ${ano}` : ""}`;

  return {
    curto,
    longo: `${DIAS_CURTOS[semana]}, ${dia} de ${nomeMes}${outroAno ? ` de ${ano}` : ""}`,
    vencido: diferenca < 0,
  };
}
