-- Prancheta · adiar sem culpa (T2.9, arquitetura §3.4).
--
-- `adiada_ate`: data local (`AAAA-MM-DD`) em que a tarefa adiada volta a aparecer. Até lá ela some
-- de Hoje e de Esta semana; na data, volta sozinha, sem marca de atraso (invariante 6). É campo
-- sincronizado como os outros (HLC por campo na coluna `hlc`), separado de `horario_agendado`,
-- que é da Agenda e dos lembretes.
--
-- As migrações já publicadas nunca mudam: mudança de esquema é sempre um arquivo novo.

ALTER TABLE tarefa ADD COLUMN adiada_ate TEXT;
