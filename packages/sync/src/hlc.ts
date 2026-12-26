// HLC (relógio lógico híbrido): hora física + contador lógico + aparelho (arquitetura §5.2).
// Garante que um evento que causou outro tenha HLC menor, mesmo com relógios desajustados,
// e que dois HLCs nunca empatem (o aparelho desempata).
//
// Serializado como string de largura fixa, para que a ordem de strings (JS e SQLite BINARY)
// seja a ordem do HLC:  <ms: 15 dígitos>:<contador: 5 dígitos>:<aparelhoId>

export type HlcTexto = string;

export interface Hlc {
  /** Milissegundos Unix (hora física, ou a maior já vista). */
  readonly ms: number;
  /** Desempate entre eventos no mesmo `ms`. */
  readonly contador: number;
  readonly aparelhoId: string;
}

const DIGITOS_MS = 15;
const DIGITOS_CONTADOR = 5;
const MAX_MS = 10 ** DIGITOS_MS - 1;
const MAX_CONTADOR = 10 ** DIGITOS_CONTADOR - 1;
const FORMATO = /^(\d{15}):(\d{5}):([^:]+)$/;

function validarAparelho(aparelhoId: string): void {
  if (aparelhoId === "" || aparelhoId.includes(":")) {
    throw new TypeError(`aparelhoId inválido para HLC: "${aparelhoId}"`);
  }
}

export function formatarHlc(hlc: Hlc): HlcTexto {
  validarAparelho(hlc.aparelhoId);
  if (!Number.isInteger(hlc.ms) || hlc.ms < 0 || hlc.ms > MAX_MS)
    throw new RangeError(`ms inválido: ${hlc.ms}`);
  if (!Number.isInteger(hlc.contador) || hlc.contador < 0 || hlc.contador > MAX_CONTADOR) {
    throw new RangeError(`contador inválido: ${hlc.contador}`);
  }
  const ms = String(hlc.ms).padStart(DIGITOS_MS, "0");
  const contador = String(hlc.contador).padStart(DIGITOS_CONTADOR, "0");
  return `${ms}:${contador}:${hlc.aparelhoId}`;
}

export function lerHlc(texto: HlcTexto): Hlc {
  const m = FORMATO.exec(texto);
  if (!m) throw new TypeError(`HLC inválido: ${texto}`);
  return { ms: Number(m[1]), contador: Number(m[2]), aparelhoId: m[3] as string };
}

/** Negativo se `a` é anterior a `b`, positivo se posterior, zero se iguais. */
export function compararHlc(a: HlcTexto, b: HlcTexto): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** O maior HLC de uma lista, ou `undefined` se ela for vazia. */
export function maiorHlc(hlcs: Iterable<HlcTexto>): HlcTexto | undefined {
  let maior: HlcTexto | undefined;
  for (const hlc of hlcs) if (maior === undefined || hlc > maior) maior = hlc;
  return maior;
}

export interface OpcoesRelogio {
  aparelhoId: string;
  /** Último HLC emitido ou recebido por este aparelho, persistido entre aberturas do app. */
  ultimo?: HlcTexto;
  /** Relógio físico em milissegundos Unix. Padrão: `Date.now`. */
  agora?: () => number;
}

export interface Relogio {
  /** HLC para uma alteração local. Sempre maior que tudo que o relógio já emitiu ou recebeu. */
  gerar(): HlcTexto;
  /**
   * Avança o relógio ao aplicar uma operação vinda de outro aparelho, para que as próximas
   * alterações locais fiquem depois dela. Devolve o HLC do evento de recebimento.
   */
  receber(remoto: HlcTexto): HlcTexto;
  /** Último HLC emitido ou recebido; é o que se persiste. */
  readonly ultimo: HlcTexto | undefined;
}

export function criarRelogio(opcoes: OpcoesRelogio): Relogio {
  const { aparelhoId } = opcoes;
  validarAparelho(aparelhoId);
  const agora = opcoes.agora ?? Date.now;
  let ms = 0;
  let contador = 0;
  let ultimo: HlcTexto | undefined;

  if (opcoes.ultimo !== undefined) {
    const anterior = lerHlc(opcoes.ultimo);
    ms = anterior.ms;
    contador = anterior.contador;
    ultimo = opcoes.ultimo;
  }

  const emitir = (): HlcTexto => {
    if (contador > MAX_CONTADOR) {
      // 100 mil eventos no mesmo ms: só acontece com relógio travado. Avança o ms em vez de falhar.
      ms++;
      contador = 0;
    }
    ultimo = formatarHlc({ ms, contador, aparelhoId });
    return ultimo;
  };

  return {
    gerar() {
      const fisico = Math.floor(agora());
      if (fisico > ms) {
        ms = fisico;
        contador = 0;
      } else {
        contador++;
      }
      return emitir();
    },

    receber(remotoTexto) {
      const remoto = lerHlc(remotoTexto);
      const fisico = Math.floor(agora());
      const novoMs = Math.max(ms, remoto.ms, fisico);
      if (novoMs === ms && novoMs === remoto.ms) contador = Math.max(contador, remoto.contador) + 1;
      else if (novoMs === ms) contador++;
      else if (novoMs === remoto.ms) contador = remoto.contador + 1;
      else contador = 0;
      ms = novoMs;
      return emitir();
    },

    get ultimo() {
      return ultimo;
    },
  };
}
