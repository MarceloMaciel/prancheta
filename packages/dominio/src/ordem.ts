// Índice fracionário: a ordem de um item numa lista é uma string, e para pôr um item entre dois
// outros basta gerar uma chave entre as deles. Reordenar muda um campo só, então dois aparelhos
// reordenando offline não entram em conflito além do LWW daquele campo (arquitetura §3.2).
//
// Algoritmo de "Implementing Fractional Indexing" (David Greenspan, Figma), como na biblioteca
// `fractional-indexing` (CC0), reescrito aqui para não trazer dependência.
//
// Formato: parte inteira (o primeiro caractere diz quantos dígitos ela tem) + parte fracionária
// sem zero no fim. Assim, acrescentar no fim ou no início da lista mantém as chaves curtas.
// Os dígitos são base 62 em ordem ASCII, então a comparação é a de bytes: `<` do JS e a colação
// BINARY do SQLite (a padrão) concordam.

const DIGITOS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const ZERO = DIGITOS[0] as string;
const ULTIMO = DIGITOS[DIGITOS.length - 1] as string;
/** Menor parte inteira possível; não pode ser usada sozinha, senão nada cabe antes dela. */
const MENOR_INTEIRO = `A${ZERO.repeat(26)}`;

export type ChaveOrdem = string;

function indice(c: string): number {
  const i = DIGITOS.indexOf(c);
  if (i < 0) throw new Error(`dígito inválido na chave de ordem: ${c}`);
  return i;
}

/** Ponto médio entre duas partes fracionárias (`b` nulo = 1). */
function pontoMedio(a: string, b: string | null): string {
  if (b !== null && a >= b) throw new Error(`${a} >= ${b}`);
  if (a.endsWith(ZERO) || b?.endsWith(ZERO)) throw new Error("parte fracionária termina em zero");
  if (b !== null) {
    let n = 0;
    while ((a[n] ?? ZERO) === b[n]) n++;
    if (n > 0) return b.slice(0, n) + pontoMedio(a.slice(n), b.slice(n));
  }
  const digitoA = a ? indice(a[0] as string) : 0;
  const digitoB = b !== null ? indice(b[0] as string) : DIGITOS.length;
  if (digitoB - digitoA > 1) return DIGITOS[Math.round((digitoA + digitoB) / 2)] as string;
  if (b !== null && b.length > 1) return b.slice(0, 1);
  return (DIGITOS[digitoA] as string) + pontoMedio(a.slice(1), null);
}

function tamanhoInteiro(cabeca: string): number {
  if (cabeca >= "a" && cabeca <= "z") return cabeca.charCodeAt(0) - "a".charCodeAt(0) + 2;
  if (cabeca >= "A" && cabeca <= "Z") return "Z".charCodeAt(0) - cabeca.charCodeAt(0) + 2;
  throw new Error(`cabeça inválida na chave de ordem: ${cabeca}`);
}

function parteInteira(chave: string): string {
  const tamanho = tamanhoInteiro(chave[0] ?? "");
  if (tamanho > chave.length) throw new Error(`chave de ordem inválida: ${chave}`);
  return chave.slice(0, tamanho);
}

export function ehChaveOrdemValida(chave: string): boolean {
  try {
    validar(chave);
    return true;
  } catch {
    return false;
  }
}

function validar(chave: string): void {
  if (chave === MENOR_INTEIRO) throw new Error(`chave de ordem inválida: ${chave}`);
  const inteiro = parteInteira(chave);
  for (const c of chave.slice(1)) indice(c);
  if (chave.slice(inteiro.length).endsWith(ZERO)) throw new Error(`chave de ordem inválida: ${chave}`);
}

function incrementarInteiro(x: string): string | null {
  const [cabeca, ...digitos] = x;
  let vaiUm = true;
  for (let i = digitos.length - 1; vaiUm && i >= 0; i--) {
    const d = indice(digitos[i] as string) + 1;
    if (d === DIGITOS.length) {
      digitos[i] = ZERO;
    } else {
      digitos[i] = DIGITOS[d] as string;
      vaiUm = false;
    }
  }
  if (!vaiUm) return (cabeca as string) + digitos.join("");
  if (cabeca === "Z") return `a${ZERO}`;
  if (cabeca === "z") return null;
  const novaCabeca = String.fromCharCode((cabeca as string).charCodeAt(0) + 1);
  if (novaCabeca > "a") digitos.push(ZERO);
  else digitos.pop();
  return novaCabeca + digitos.join("");
}

function decrementarInteiro(x: string): string | null {
  const [cabeca, ...digitos] = x;
  let emprestimo = true;
  for (let i = digitos.length - 1; emprestimo && i >= 0; i--) {
    const d = indice(digitos[i] as string) - 1;
    if (d === -1) {
      digitos[i] = ULTIMO;
    } else {
      digitos[i] = DIGITOS[d] as string;
      emprestimo = false;
    }
  }
  if (!emprestimo) return (cabeca as string) + digitos.join("");
  if (cabeca === "a") return `Z${ULTIMO}`;
  if (cabeca === "A") return null;
  const novaCabeca = String.fromCharCode((cabeca as string).charCodeAt(0) - 1);
  if (novaCabeca < "Z") digitos.push(ULTIMO);
  else digitos.pop();
  return novaCabeca + digitos.join("");
}

/**
 * Chave estritamente entre `antes` e `depois`. `null` significa a ponta da lista:
 * `chaveEntre(null, null)` é a primeira chave, `chaveEntre(ultima, null)` vai para o fim.
 */
export function chaveEntre(antes: ChaveOrdem | null, depois: ChaveOrdem | null): ChaveOrdem {
  if (antes !== null) validar(antes);
  if (depois !== null) validar(depois);
  if (antes !== null && depois !== null && antes >= depois) {
    throw new Error(`chaves fora de ordem: ${antes} >= ${depois}`);
  }

  if (antes === null) {
    if (depois === null) return `a${ZERO}`;
    const inteiro = parteInteira(depois);
    const fracao = depois.slice(inteiro.length);
    if (inteiro === MENOR_INTEIRO) return inteiro + pontoMedio("", fracao);
    if (inteiro < depois) return inteiro;
    const menor = decrementarInteiro(inteiro);
    if (menor === null) throw new Error("não há chave antes desta");
    return menor;
  }

  const inteiroA = parteInteira(antes);
  const fracaoA = antes.slice(inteiroA.length);
  if (depois === null) {
    const maior = incrementarInteiro(inteiroA);
    return maior ?? inteiroA + pontoMedio(fracaoA, null);
  }

  const inteiroB = parteInteira(depois);
  const fracaoB = depois.slice(inteiroB.length);
  if (inteiroA === inteiroB) return inteiroA + pontoMedio(fracaoA, fracaoB);
  const maior = incrementarInteiro(inteiroA);
  if (maior === null) throw new Error("não há chave depois desta");
  if (maior < depois) return maior;
  return inteiroA + pontoMedio(fracaoA, null);
}
