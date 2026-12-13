// IDs fixos da semente do banco (arquitetura §3.5). Repetidos em sql/0001_esquema_v1.sql;
// o teste do esquema confere que os dois concordam.

export const ESPACO_PADRAO_ID = "00000000-0000-7000-8000-000000000001";
export const AREA_PESSOAL_ID = "00000000-0000-7000-8000-000000000002";
export const AREA_TRABALHO_ID = "00000000-0000-7000-8000-000000000003";
export const CONFIGURACAO_ID = "00000000-0000-7000-8000-000000000004";

/** Tabelas sincronizadas: cada uma tem `id` e a coluna JSON `hlc` com o HLC por campo. */
export const TABELAS_SINCRONIZADAS = [
  "espaco",
  "area",
  "configuracao",
  "tarefa",
  "ocorrencia",
  "evento",
  "pagina",
  "bloco",
  "vinculo",
  "anexo",
  "fonte_calendario",
] as const;

export type TabelaSincronizada = (typeof TABELAS_SINCRONIZADAS)[number];
