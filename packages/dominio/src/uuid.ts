// UUIDv7 (RFC 9562): 48 bits de milissegundos Unix + versão + 74 bits aleatórios.
// IDs gerados no aparelho, ordenáveis pela hora de criação (invariante 2).
//
// Dentro do mesmo milissegundo, os 12 bits de `rand_a` funcionam como contador (método 1 da
// RFC), para que IDs gerados em sequência saiam em ordem crescente também no mesmo aparelho.

export type Uuid = string;

export interface OpcoesGeradorUuid {
  /** Relógio em milissegundos Unix. Padrão: `Date.now`. */
  agora?: () => number;
  /** Preenche o vetor com bytes aleatórios. Padrão: `crypto.getRandomValues`. */
  aleatorio?: (bytes: Uint8Array<ArrayBuffer>) => void;
}

const MAX_TIMESTAMP = 2 ** 48 - 1;
const MAX_CONTADOR = 0xfff;
const FORMATO_UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function criarGeradorUuidV7(opcoes: OpcoesGeradorUuid = {}): () => Uuid {
  const agora = opcoes.agora ?? Date.now;
  const aleatorio = opcoes.aleatorio ?? ((bytes: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(bytes));
  let ultimoMs = -1;
  let contador = 0;

  return () => {
    let ms = Math.floor(agora());
    const bytes = new Uint8Array(16);
    aleatorio(bytes);

    if (ms > ultimoMs) {
      // Começa o contador na metade de baixo, para sobrar espaço antes de estourar.
      contador = ((bytes[6] ?? 0) & 0x07) * 0x100 + (bytes[7] ?? 0);
    } else {
      // Mesmo milissegundo, ou relógio voltou: continua do último e incrementa.
      ms = ultimoMs;
      contador++;
      if (contador > MAX_CONTADOR) {
        ms++;
        contador = 0;
      }
    }
    if (ms < 0 || ms > MAX_TIMESTAMP) throw new RangeError(`timestamp fora do intervalo do UUIDv7: ${ms}`);
    ultimoMs = ms;

    // 48 bits de timestamp, big-endian. Divisão em vez de shift: shift em JS é de 32 bits.
    let t = ms;
    for (let i = 5; i >= 0; i--) {
      bytes[i] = t % 256;
      t = Math.floor(t / 256);
    }
    bytes[6] = 0x70 | (contador >> 8);
    bytes[7] = contador & 0xff;
    bytes[8] = 0x80 | ((bytes[8] ?? 0) & 0x3f);

    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  };
}

/** Gera um UUIDv7 com o relógio e o gerador aleatório do sistema. */
export const uuidv7: () => Uuid = criarGeradorUuidV7();

export function ehUuidV7(valor: string): boolean {
  return FORMATO_UUID_V7.test(valor);
}

/** Milissegundos Unix gravados no UUIDv7. */
export function timestampDoUuidV7(id: Uuid): number {
  if (!ehUuidV7(id)) throw new TypeError(`não é um UUIDv7: ${id}`);
  return Number.parseInt(id.slice(0, 8) + id.slice(9, 13), 16);
}
