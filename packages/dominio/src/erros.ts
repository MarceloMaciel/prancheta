/** Regra de domínio violada. A mensagem vai para a interface: nunca inclui conteúdo do usuário. */
export class ErroDominio extends Error {
  override name = "ErroDominio";
}
