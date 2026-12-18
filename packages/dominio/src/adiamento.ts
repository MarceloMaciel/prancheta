// Adiar sem culpa (T2.9, arquitetura §3.4).
//
// Adiar não muda o "quando": a tarefa de Hoje continua em Hoje, mas some até amanhã; a de Esta
// semana continua em Esta semana, mas some até a próxima segunda. A data fica em `adiadaAte`
// (migração 0003) e, quando chega, a tarefa volta sozinha, sem marca de atraso (invariante 6).
// Cada adiamento soma um em `adiamentos`; a partir do 3º, a interface sugere com gentileza
// quebrar, mover para Algum dia ou apagar, e "só adiar" continua possível.
//
// Funções puras, como em `tarefa.ts`: devolvem os campos a gravar.

import { ErroDominio } from "./erros";
import { type DataLocal, diaDaSemana, somarDias } from "./recorrencia";
import type { CamposTarefa, Tarefa } from "./tarefa";

/** A partir de quantos adiamentos (contando o que está sendo feito) a sugestão aparece. */
export const ADIAMENTOS_PARA_SUGERIR = 3;

/** Só se adia o que tem um "quando" com prazo curto: Hoje ou Esta semana. */
export function podeAdiar(tarefa: Tarefa): boolean {
  return (
    tarefa.apagadoEm === null &&
    tarefa.concluidaEm === null &&
    (tarefa.quando === "hoje" || tarefa.quando === "semana")
  );
}

/** Adiada e ainda escondida: a data em que volta ainda não chegou. */
export function estaAdiada(tarefa: Tarefa, hoje: DataLocal): boolean {
  return tarefa.adiadaAte !== null && tarefa.adiadaAte > hoje;
}

/** Dia em que a tarefa volta: Hoje → amanhã; Esta semana → a próxima segunda (semana ISO). */
export function voltaEm(quando: "hoje" | "semana", hoje: DataLocal): DataLocal {
  return quando === "hoje" ? somarDias(hoje, 1) : somarDias(hoje, 8 - diaDaSemana(hoje));
}

/** Campos do adiamento: a data em que volta e mais um na contagem. */
export function adiamento(tarefa: Tarefa, hoje: DataLocal): CamposTarefa {
  if (tarefa.apagadoEm !== null) throw new ErroDominio("Essa tarefa foi apagada.");
  if (!podeAdiar(tarefa)) throw new ErroDominio("Só dá para adiar o que está em Hoje ou Esta semana.");
  const quando = tarefa.quando as "hoje" | "semana";
  return { adiada_ate: voltaEm(quando, hoje), adiamentos: tarefa.adiamentos + 1 };
}

/** Este adiamento (o próximo) já merece a sugestão gentil? */
export function sugerirAoAdiar(tarefa: Tarefa): boolean {
  return tarefa.adiamentos + 1 >= ADIAMENTOS_PARA_SUGERIR;
}

/**
 * Partes de uma tarefa quebrada, uma por linha digitada (sem linhas em branco e sem espaços nas
 * pontas). Recusa se não sobrar nenhuma: quebrar em nada apagaria a tarefa sem querer.
 */
export function partesDaQuebra(texto: string): string[] {
  const partes = texto
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .filter((linha) => linha !== "");
  if (partes.length === 0) throw new ErroDominio("Escreva pelo menos uma parte, uma por linha.");
  return partes;
}
