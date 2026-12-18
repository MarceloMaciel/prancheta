-- Prancheta · nota de conclusão (T2.13, arquitetura §3.8).
--
-- `nota`: texto curto, opcional, daquela conclusão ("dentista disse para voltar em 4 meses"). O
-- `notas` da tarefa continua sendo a descrição do item. É campo sincronizado como os outros (HLC
-- por campo na coluna `hlc`). Desfazer a conclusão não apaga a nota.
--
-- As migrações já publicadas nunca mudam: mudança de esquema é sempre um arquivo novo.

ALTER TABLE ocorrencia ADD COLUMN nota TEXT;
