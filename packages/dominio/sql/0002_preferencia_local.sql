-- Prancheta · preferências deste aparelho (O2.0).
--
-- Fora da sync: sem `hlc`, sem operação, nunca vai para o destino. Guarda o `aparelho_id` (gerado
-- no primeiro uso) e, depois, outras preferências do aparelho (tema, filtro de área: §12.1, §3.5).
-- O último HLC não fica aqui: é o max(hlc) de `operacao`, gravado na mesma transação da escrita.
--
-- As migrações já publicadas nunca mudam: o sqlx guarda o checksum e recusa abrir um banco cuja
-- migração aplicada foi alterada. Mudança de esquema é sempre um arquivo novo.

CREATE TABLE preferencia_local (
  chave TEXT PRIMARY KEY,
  valor TEXT NOT NULL
) STRICT;
