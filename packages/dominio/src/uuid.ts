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

// UUIDv5 (RFC 9562 §5.5): SHA-1 de namespace + nome. Mesma entrada, mesmo ID, em qualquer
// aparelho. Usado só onde dois aparelhos precisam chegar ao mesmo item sem conversar: as
// ocorrências que o app cria sozinho (T2.8, arquitetura §13). O resto continua UUIDv7.

const FORMATO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function rotl(x: number, n: number): number {
  return (x << n) | (x >>> (32 - n));
}

/** SHA-1 de bytes. Não é para segurança: só para derivar IDs, como manda o UUIDv5. */
export function sha1(dados: Uint8Array): Uint8Array {
  const bits = dados.length * 8;
  const tamanho = (((dados.length + 8) >> 6) + 1) * 64;
  const msg = new Uint8Array(tamanho);
  msg.set(dados);
  msg[dados.length] = 0x80;
  const vista = new DataView(msg.buffer);
  vista.setUint32(tamanho - 8, Math.floor(bits / 2 ** 32));
  vista.setUint32(tamanho - 4, bits >>> 0);

  const h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const w = new Array<number>(80);
  for (let bloco = 0; bloco < tamanho; bloco += 64) {
    for (let i = 0; i < 16; i++) w[i] = vista.getUint32(bloco + i * 4);
    for (let i = 16; i < 80; i++) {
      w[i] = rotl(
        (w[i - 3] as number) ^ (w[i - 8] as number) ^ (w[i - 14] as number) ^ (w[i - 16] as number),
        1,
      );
    }
    let [a, b, c, d, e] = h as [number, number, number, number, number];
    for (let i = 0; i < 80; i++) {
      let f: number;
      let k: number;
      if (i < 20) {
        f = (b & c) | (~b & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = b ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (b & c) | (b & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = b ^ c ^ d;
        k = 0xca62c1d6;
      }
      const t = (rotl(a, 5) + f + e + k + (w[i] as number)) >>> 0;
      e = d;
      d = c;
      c = rotl(b, 30) >>> 0;
      b = a;
      a = t;
    }
    h[0] = ((h[0] as number) + a) >>> 0;
    h[1] = ((h[1] as number) + b) >>> 0;
    h[2] = ((h[2] as number) + c) >>> 0;
    h[3] = ((h[3] as number) + d) >>> 0;
    h[4] = ((h[4] as number) + e) >>> 0;
  }
  const saida = new Uint8Array(20);
  const vistaSaida = new DataView(saida.buffer);
  h.forEach((v, i) => {
    vistaSaida.setUint32(i * 4, v);
  });
  return saida;
}

function bytesDoUuid(id: Uuid): Uint8Array {
  if (!FORMATO_UUID.test(id)) throw new TypeError(`UUID inválido: ${id}`);
  const hex = id.replaceAll("-", "");
  return Uint8Array.from({ length: 16 }, (_, i) => Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16));
}

/** Nome em ASCII (IDs e datas): basta um byte por caractere, sem precisar de TextEncoder. */
function bytesAscii(texto: string): Uint8Array {
  return Uint8Array.from(texto, (c) => {
    const codigo = c.charCodeAt(0);
    if (codigo > 0x7f) throw new TypeError("nome do UUIDv5 precisa ser ASCII");
    return codigo;
  });
}

export function uuidv5(namespace: Uuid, nome: string): Uuid {
  const ns = bytesDoUuid(namespace);
  const n = bytesAscii(nome);
  const entrada = new Uint8Array(ns.length + n.length);
  entrada.set(ns);
  entrada.set(n, ns.length);
  const bytes = sha1(entrada).slice(0, 16);
  bytes[6] = 0x50 | ((bytes[6] as number) & 0x0f);
  bytes[8] = 0x80 | ((bytes[8] as number) & 0x3f);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
