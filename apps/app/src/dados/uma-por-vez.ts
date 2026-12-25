/**
 * Ignora uma ação repetida enquanto a primeira, da mesma chave, não terminou (toque duplo em
 * concluir). Devolve `undefined` para a ignorada. Chaves diferentes não esperam umas às outras.
 */
export function criarUmaPorVez(): <T>(chave: string, fazer: () => Promise<T>) => Promise<T | undefined> {
  const emAndamento = new Set<string>();
  return async (chave, fazer) => {
    if (emAndamento.has(chave)) return undefined;
    emAndamento.add(chave);
    try {
      return await fazer();
    } finally {
      emAndamento.delete(chave);
    }
  };
}
