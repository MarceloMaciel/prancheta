// Formato da coluna `tarefa.recorrencia` (JSON), com os três tipos da arquitetura §3.3.
//
// `validarRecorrencia` recebe o valor como veio (do banco, da sync ou da interface) e devolve uma
// cópia normalizada só com os campos conhecidos, ou lança `ErroDominio`.
//
// Reservado para a A4.8 (lembretes de tratamento, §3.7): `termino` e `horarios` na `data_fixa`.
// O formato e a validação já existem; o término por data e por número de vezes já vale para as
// datas. Os horários ainda não geram ocorrências, e término por vezes junto de horários (contar
// doses, não dias) é recusado até a A4.8 decidir a conta.

import { ErroDominio } from "../erros";
import { type DataLocal, type DiaSemana, diasNoMes, ehDataLocal } from "./data-local";

export type RegraDataFixa =
  | { freq: "diaria" }
  | { freq: "semanal"; dias: DiaSemana[] }
  | { freq: "mensal"; dia: number | "ultimo" }
  | { freq: "anual"; mes: number; dia: number };

/** COUNT ou UNTIL do RRULE: termina depois de N vezes ou na data (inclusive). */
export type Termino = { vezes: number } | { ate: DataLocal };

/** Vários horários no dia (`HH:MM`): lista fixa, ou de N em N horas a partir do primeiro. */
export type Horarios = { lista: string[] } | { aCadaHoras: number; primeiro: string };

export type RecorrenciaDataFixa = {
  tipo: "data_fixa";
  /** Primeiro dia possível; também é o ponto de partida da contagem do término por vezes. */
  inicio: DataLocal;
  regra: RegraDataFixa;
  termino?: Termino;
  horarios?: Horarios;
};

export const UNIDADES_INTERVALO = ["dia", "semana", "mes"] as const;
export type UnidadeIntervalo = (typeof UNIDADES_INTERVALO)[number];

export type RecorrenciaAposConclusao = {
  tipo: "apos_conclusao";
  intervalo: number;
  unidade: UnidadeIntervalo;
};

export const PERIODOS_FREQUENCIA = ["semana", "mes"] as const;
export type PeriodoFrequencia = (typeof PERIODOS_FREQUENCIA)[number];

export type RecorrenciaFrequencia = {
  tipo: "frequencia";
  /** Quantas vezes por período (5 em "louça 5x/semana"). */
  meta: number;
  periodo: PeriodoFrequencia;
};

export type Recorrencia = RecorrenciaDataFixa | RecorrenciaAposConclusao | RecorrenciaFrequencia;

/** Limites para a conta nunca ficar presa num laço longo, e para pegar erro de digitação. */
export const MAX_VEZES = 1000;
export const MAX_INTERVALO = 999;
export const MAX_META = 99;

const HORARIO = /^([01]\d|2[0-3]):[0-5]\d$/;

function invalida(): never {
  throw new ErroDominio("Essa repetição não é válida.");
}

function objeto(valor: unknown): Record<string, unknown> {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) invalida();
  return valor as Record<string, unknown>;
}

function inteiro(valor: unknown, min: number, max: number): number {
  if (typeof valor !== "number" || !Number.isInteger(valor) || valor < min || valor > max) invalida();
  return valor;
}

function umDe<T extends string>(valor: unknown, opcoes: readonly T[]): T {
  if (typeof valor !== "string" || !(opcoes as readonly string[]).includes(valor)) invalida();
  return valor as T;
}

function data(valor: unknown): DataLocal {
  if (!ehDataLocal(valor)) invalida();
  return valor;
}

function validarRegra(valor: unknown): RegraDataFixa {
  const r = objeto(valor);
  switch (r.freq) {
    case "diaria":
      return { freq: "diaria" };
    case "semanal": {
      if (!Array.isArray(r.dias) || r.dias.length === 0) invalida();
      const dias = [...new Set(r.dias.map((d) => inteiro(d, 1, 7) as DiaSemana))].sort((a, b) => a - b);
      return { freq: "semanal", dias };
    }
    case "mensal":
      return { freq: "mensal", dia: r.dia === "ultimo" ? "ultimo" : inteiro(r.dia, 1, 31) };
    case "anual": {
      const mes = inteiro(r.mes, 1, 12);
      // 29/fev é aceito (cai em 28/fev nos anos comuns); 30/fev não existe em ano nenhum.
      return { freq: "anual", mes, dia: inteiro(r.dia, 1, diasNoMes(2000, mes)) };
    }
    default:
      return invalida();
  }
}

function validarTermino(valor: unknown, inicio: DataLocal): Termino {
  const t = objeto(valor);
  if ("vezes" in t === "ate" in t) invalida();
  if ("vezes" in t) return { vezes: inteiro(t.vezes, 1, MAX_VEZES) };
  const ate = data(t.ate);
  if (ate < inicio) invalida();
  return { ate };
}

function validarHorarios(valor: unknown): Horarios {
  const h = objeto(valor);
  const horario = (x: unknown): string => {
    if (typeof x !== "string" || !HORARIO.test(x)) invalida();
    return x;
  };
  if ("lista" in h) {
    if (!Array.isArray(h.lista) || h.lista.length === 0) invalida();
    return { lista: [...new Set(h.lista.map(horario))].sort() };
  }
  return { aCadaHoras: inteiro(h.aCadaHoras, 1, 23), primeiro: horario(h.primeiro) };
}

function validarDataFixa(r: Record<string, unknown>): RecorrenciaDataFixa {
  const inicio = data(r.inicio);
  const rec: RecorrenciaDataFixa = { tipo: "data_fixa", inicio, regra: validarRegra(r.regra) };
  if (r.termino !== undefined) rec.termino = validarTermino(r.termino, inicio);
  if (r.horarios !== undefined) rec.horarios = validarHorarios(r.horarios);
  if (rec.horarios && rec.termino && "vezes" in rec.termino) {
    throw new ErroDominio("Repetir um número de vezes com vários horários no dia ainda não é possível.");
  }
  return rec;
}

export function validarRecorrencia(valor: unknown): Recorrencia {
  const r = objeto(valor);
  switch (r.tipo) {
    case "data_fixa":
      return validarDataFixa(r);
    case "apos_conclusao":
      return {
        tipo: "apos_conclusao",
        intervalo: inteiro(r.intervalo, 1, MAX_INTERVALO),
        unidade: umDe(r.unidade, UNIDADES_INTERVALO),
      };
    case "frequencia":
      return {
        tipo: "frequencia",
        meta: inteiro(r.meta, 1, MAX_META),
        periodo: umDe(r.periodo, PERIODOS_FREQUENCIA),
      };
    default:
      return invalida();
  }
}
