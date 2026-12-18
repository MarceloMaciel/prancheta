// Data de calendário sem hora e sem fuso ("2026-12-10"), como o usuário pensa em "dia 10".
//
// As contas são feitas sobre ano/mês/dia com `Date.UTC`, que não tem horário de verão: somar um
// dia nunca vira 23 nem 25 horas. O fuso só entra ao converter um instante (ms) para a data local
// do aparelho, em `dataLocalDe`.

/** Data no formato `AAAA-MM-DD`. */
export type DataLocal = string;

/** Dia da semana ISO: 1 = segunda … 7 = domingo. */
export type DiaSemana = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;
const DIA_MS = 86_400_000;

function doisDigitos(n: number): string {
  return String(n).padStart(2, "0");
}

export function montarData(ano: number, mes: number, dia: number): DataLocal {
  return `${String(ano).padStart(4, "0")}-${doisDigitos(mes)}-${doisDigitos(dia)}`;
}

export function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

export function ehDataLocal(valor: unknown): valor is DataLocal {
  if (typeof valor !== "string") return false;
  const m = FORMATO.exec(valor);
  if (!m) return false;
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= diasNoMes(Number(m[1]), mes);
}

export function partesDaData(data: DataLocal): { ano: number; mes: number; dia: number } {
  const m = FORMATO.exec(data);
  if (!m || !ehDataLocal(data)) throw new TypeError(`data inválida: ${data}`);
  return { ano: Number(m[1]), mes: Number(m[2]), dia: Number(m[3]) };
}

function utc(data: DataLocal): number {
  const { ano, mes, dia } = partesDaData(data);
  return Date.UTC(ano, mes - 1, dia);
}

function deUtc(ms: number): DataLocal {
  const d = new Date(ms);
  return montarData(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function somarDias(data: DataLocal, dias: number): DataLocal {
  return deUtc(utc(data) + dias * DIA_MS);
}

/** Dias de `de` até `ate` (negativo se `ate` vem antes). */
export function diasEntre(de: DataLocal, ate: DataLocal): number {
  return Math.round((utc(ate) - utc(de)) / DIA_MS);
}

export function diaDaSemana(data: DataLocal): DiaSemana {
  const domingoZero = new Date(utc(data)).getUTCDay();
  return (domingoZero === 0 ? 7 : domingoZero) as DiaSemana;
}

/** Dia N do mês; se o mês for mais curto, o último dia (31 em abril → 30; 29/fev → 28). */
export function diaNoMes(ano: number, mes: number, dia: number): DataLocal {
  return montarData(ano, mes, Math.min(dia, diasNoMes(ano, mes)));
}

/** Data local do aparelho num instante (ms Unix), no fuso atual do sistema. */
export function dataLocalDe(instante: number): DataLocal {
  const d = new Date(instante);
  return montarData(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** Milissegundos até a próxima meia-noite local (o começo do dia seguinte no fuso do aparelho). */
export function msAteOProximoDia(instante: number): number {
  const d = new Date(instante);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - instante;
}
