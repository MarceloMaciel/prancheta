-- Prancheta · esquema SQLite v1 (F1.3). Entidades de docs/arquitetura.md §3.2.
--
-- Convenções de toda tabela sincronizada:
--   id          UUIDv7 gerado no aparelho (TEXT). Exceções: as linhas da semente, com IDs fixos.
--   hlc         JSON {campo: HLC} com o HLC da última alteração de cada campo (§13, F1.3).
--               Campo ausente = nunca alterado desde a semente/criação sem HLC: perde para qualquer
--               operação. O merge compara e grava valor + HLC num UPDATE só.
--   apagado_em  apagamento lógico, ms Unix (invariante 2). Área não tem: só arquiva (§3.5).
--   ordem       índice fracionário (TEXT, comparação BINARY).
-- Datas de sistema (concluída, apagada, arquivada) são INTEGER em ms Unix; datas do usuário são
-- TEXT ISO 8601 ('2026-12-13' ou '2026-12-13T14:00:00-03:00'). Listas (tags, lembretes, apelidos,
-- provedores) são JSON e trocam inteiras numa operação LWW.
--
-- Sem FOREIGN KEY de propósito: a sync pode trazer um item antes da área, da tarefa ou da página
-- a que ele pertence (§3.5: "aparece na área padrão até a área chegar").
--
-- Escrita só pela camada de operações (invariante 1). A semente no fim é a única exceção: é
-- idêntica em todo aparelho e não tem HLC, então não gera operação nem conflito.

CREATE TABLE espaco (
  id          TEXT PRIMARY KEY,
  nome        TEXT NOT NULL,
  provedores  TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(provedores) AND json_type(provedores) = 'array'),
  apagado_em  INTEGER,
  hlc         TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;

CREATE TABLE area (
  id           TEXT PRIMARY KEY,
  nome         TEXT NOT NULL,
  cor          TEXT NOT NULL,            -- token semântico: 'area.1' … 'area.N'
  icone        TEXT,
  apelidos     TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(apelidos) AND json_type(apelidos) = 'array'),
  ordem        TEXT NOT NULL,
  arquivada_em INTEGER,
  hlc          TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;

-- Linha única (ID fixo), sincronizada como qualquer dado (§3.5).
CREATE TABLE configuracao (
  id             TEXT PRIMARY KEY CHECK (id = '00000000-0000-7000-8000-000000000004'),
  area_padrao_id TEXT NOT NULL,
  hlc            TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;

CREATE TABLE tarefa (
  id               TEXT PRIMARY KEY,
  espaco_id        TEXT NOT NULL,
  area_id          TEXT NOT NULL,
  titulo           TEXT NOT NULL,
  notas            TEXT,
  quando           TEXT CHECK (quando IN ('hoje', 'semana', 'algum_dia')),
  prazo            TEXT,
  horario_agendado TEXT,
  recorrencia      TEXT CHECK (recorrencia IS NULL OR json_valid(recorrencia)),
  lembretes        TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(lembretes) AND json_type(lembretes) = 'array'),
  tags             TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags) AND json_type(tags) = 'array'),
  concluida_em     INTEGER,
  adiamentos       INTEGER NOT NULL DEFAULT 0 CHECK (adiamentos >= 0),
  ordem            TEXT NOT NULL,
  apagado_em       INTEGER,
  hlc              TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;
CREATE INDEX tarefa_area ON tarefa (area_id) WHERE apagado_em IS NULL;

CREATE TABLE ocorrencia (
  id           TEXT PRIMARY KEY,
  tarefa_id    TEXT NOT NULL,            -- a área vem da tarefa
  referencia   TEXT NOT NULL,            -- data ('2026-12-13') ou período ('2026-W50', '2026-12')
  concluida_em INTEGER,
  arquivada_em INTEGER,
  apagado_em   INTEGER,
  hlc          TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;
CREATE INDEX ocorrencia_tarefa ON ocorrencia (tarefa_id, referencia);

CREATE TABLE evento (
  id          TEXT PRIMARY KEY,
  espaco_id   TEXT NOT NULL,
  area_id     TEXT NOT NULL,
  titulo      TEXT NOT NULL,
  inicio      TEXT NOT NULL,
  fim         TEXT NOT NULL,
  dia_inteiro INTEGER NOT NULL DEFAULT 0 CHECK (dia_inteiro IN (0, 1)),
  local       TEXT,
  notas       TEXT,
  recorrencia TEXT CHECK (recorrencia IS NULL OR json_valid(recorrencia)),
  lembretes   TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(lembretes) AND json_type(lembretes) = 'array'),
  origem      TEXT NOT NULL DEFAULT 'local' CHECK (origem = 'local' OR origem LIKE 'ical:%'),
  apagado_em  INTEGER,
  hlc         TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;
CREATE INDEX evento_inicio ON evento (inicio) WHERE apagado_em IS NULL;

-- Subpágina tem a mesma área da raiz (§3.5); a camada de operações mantém isso.
CREATE TABLE pagina (
  id         TEXT PRIMARY KEY,
  espaco_id  TEXT NOT NULL,
  area_id    TEXT NOT NULL,
  pai_id     TEXT,
  titulo     TEXT NOT NULL DEFAULT '',
  ordem      TEXT NOT NULL,
  apagado_em INTEGER,
  hlc        TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;
CREATE INDEX pagina_pai ON pagina (pai_id, ordem);

CREATE TABLE bloco (
  id         TEXT PRIMARY KEY,
  pagina_id  TEXT NOT NULL,
  tipo       TEXT NOT NULL,              -- paragrafo, titulo, checklist, lista, … (livre: diagrama/mapa um dia)
  conteudo   TEXT NOT NULL DEFAULT '',
  ordem      TEXT NOT NULL,
  apagado_em INTEGER,
  hlc        TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;
CREATE INDEX bloco_pagina ON bloco (pagina_id, ordem);

-- Vínculo genérico entre quaisquer dois itens (menção de tarefa no Caderno, página de estudo
-- ligada a um evento, …). Os tipos são texto livre de propósito: entidades futuras (mapas mentais,
-- diagramas) entram sem refazer a tabela, já que o SQLite não altera CHECK sem recriá-la.
-- A camada de operações valida os tipos que conhece.
CREATE TABLE vinculo (
  id           TEXT PRIMARY KEY,
  origem_tipo  TEXT NOT NULL,            -- nome da tabela: 'tarefa', 'evento', 'pagina', 'bloco', …
  origem_id    TEXT NOT NULL,
  destino_tipo TEXT NOT NULL,
  destino_id   TEXT NOT NULL,
  apagado_em   INTEGER,
  hlc          TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;
CREATE INDEX vinculo_origem ON vinculo (origem_tipo, origem_id);
CREATE INDEX vinculo_destino ON vinculo (destino_tipo, destino_id);

CREATE TABLE anexo (
  id          TEXT PRIMARY KEY,
  dono_tipo   TEXT NOT NULL,             -- nome da tabela do dono; livre, como em vinculo
  dono_id     TEXT NOT NULL,
  nome        TEXT NOT NULL,
  mime        TEXT NOT NULL,
  tamanho     INTEGER NOT NULL CHECK (tamanho >= 0),
  hash        TEXT NOT NULL,
  provedor_id TEXT NOT NULL,
  apagado_em  INTEGER,
  hlc         TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;
CREATE INDEX anexo_dono ON anexo (dono_tipo, dono_id);

-- A URL secreta do iCal fica no keystore (invariante 4); aqui só a referência para achá-la lá.
CREATE TABLE fonte_calendario (
  id              TEXT PRIMARY KEY,
  nome            TEXT NOT NULL,
  tipo            TEXT NOT NULL DEFAULT 'ical' CHECK (tipo = 'ical'),
  url_secreta_ref TEXT NOT NULL,
  cor             TEXT NOT NULL,
  area_id         TEXT NOT NULL,
  ultima_leitura  INTEGER,
  apagado_em      INTEGER,
  hlc             TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(hlc) AND json_type(hlc) = 'object')
) STRICT;

-- Log local de operações (§5.1): append-only, uma linha por campo alterado.
CREATE TABLE operacao (
  id          TEXT PRIMARY KEY,          -- UUIDv7
  entidade    TEXT NOT NULL,             -- nome da tabela
  entidade_id TEXT NOT NULL,
  campo       TEXT NOT NULL,
  valor       TEXT,                      -- JSON do valor novo
  hlc         TEXT NOT NULL,
  aparelho_id TEXT NOT NULL
) STRICT;
CREATE INDEX operacao_hlc ON operacao (hlc);
CREATE INDEX operacao_entidade ON operacao (entidade, entidade_id);

CREATE TRIGGER operacao_sem_update BEFORE UPDATE ON operacao
BEGIN SELECT RAISE(ABORT, 'operacao é append-only'); END;
CREATE TRIGGER operacao_sem_delete BEFORE DELETE ON operacao
BEGIN SELECT RAISE(ABORT, 'operacao é append-only'); END;

-- Apagar é lógico (invariante 2): DELETE nas tabelas de dados é recusado pelo próprio banco.
CREATE TRIGGER espaco_sem_delete BEFORE DELETE ON espaco BEGIN SELECT RAISE(ABORT, 'apagar é lógico'); END;
CREATE TRIGGER area_sem_delete BEFORE DELETE ON area BEGIN SELECT RAISE(ABORT, 'área só arquiva'); END;
CREATE TRIGGER configuracao_sem_delete BEFORE DELETE ON configuracao BEGIN SELECT RAISE(ABORT, 'apagar é lógico'); END;
CREATE TRIGGER tarefa_sem_delete BEFORE DELETE ON tarefa BEGIN SELECT RAISE(ABORT, 'apagar é lógico'); END;
CREATE TRIGGER ocorrencia_sem_delete BEFORE DELETE ON ocorrencia BEGIN SELECT RAISE(ABORT, 'apagar é lógico'); END;
CREATE TRIGGER evento_sem_delete BEFORE DELETE ON evento BEGIN SELECT RAISE(ABORT, 'apagar é lógico'); END;
CREATE TRIGGER pagina_sem_delete BEFORE DELETE ON pagina BEGIN SELECT RAISE(ABORT, 'apagar é lógico'); END;
CREATE TRIGGER bloco_sem_delete BEFORE DELETE ON bloco BEGIN SELECT RAISE(ABORT, 'apagar é lógico'); END;
CREATE TRIGGER vinculo_sem_delete BEFORE DELETE ON vinculo BEGIN SELECT RAISE(ABORT, 'apagar é lógico'); END;
CREATE TRIGGER anexo_sem_delete BEFORE DELETE ON anexo BEGIN SELECT RAISE(ABORT, 'apagar é lógico'); END;
CREATE TRIGGER fonte_calendario_sem_delete BEFORE DELETE ON fonte_calendario BEGIN SELECT RAISE(ABORT, 'apagar é lógico'); END;

-- Semente com IDs fixos (§3.5): dois aparelhos que começam do zero têm as mesmas linhas, e o
-- `hlc` vazio faz qualquer alteração real (renomear Pessoal, trocar a área padrão) vencer.
-- Os IDs repetem os de packages/dominio/src/esquema.ts.
INSERT INTO espaco (id, nome) VALUES ('00000000-0000-7000-8000-000000000001', 'Principal');
INSERT INTO area (id, nome, cor, apelidos, ordem) VALUES
  ('00000000-0000-7000-8000-000000000002', 'Pessoal', 'area.1', '["pessoal"]', 'a0'),
  ('00000000-0000-7000-8000-000000000003', 'Trabalho', 'area.2', '["trabalho"]', 'a1');
INSERT INTO configuracao (id, area_padrao_id) VALUES
  ('00000000-0000-7000-8000-000000000004', '00000000-0000-7000-8000-000000000002');
