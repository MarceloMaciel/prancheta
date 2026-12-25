// Ajustes (T2.11, T2.12; docs/telas.md): modo claro/escuro deste aparelho, áreas e área padrão.
// Cada mudança vale na hora; não há "Salvar". Sem filtro de área e sem barra de captura.

import { type Area, CORES_AREA } from "@prancheta/dominio";
import { useState } from "react";
import { IconeVoltar } from "../componentes/Icones";
import { PontoArea } from "../componentes/MarcadorArea";
import { SeletorArea } from "../componentes/SeletorArea";
import type { Dados } from "../dados/useDados";
import { escolherModo, lerPreferenciaModo, type PreferenciaModo } from "../tema";

interface Props {
  dados: Dados;
  aoVoltar?: () => void;
  aoEditarArea: (id: string) => void;
  aoCriarArea: (nome: string, cor: string) => Promise<boolean>;
  aoDesarquivar: (id: string) => void;
  aoTrocarPadrao: (id: string) => void;
}

const MODOS: { id: PreferenciaModo; nome: string }[] = [
  { id: "sistema", nome: "Sistema" },
  { id: "claro", nome: "Claro" },
  { id: "escuro", nome: "Escuro" },
];

/** A primeira cor que nenhuma área ativa usa (ou a primeira, se todas estiverem em uso). */
function corLivre(areas: readonly Area[]): string {
  const usadas = new Set(areas.filter((a) => a.arquivadaEm === null).map((a) => a.cor));
  return CORES_AREA.find((c) => !usadas.has(c)) ?? CORES_AREA[0];
}

export function Ajustes({
  dados,
  aoVoltar,
  aoEditarArea,
  aoCriarArea,
  aoDesarquivar,
  aoTrocarPadrao,
}: Props) {
  const [modo, setModo] = useState<PreferenciaModo>(lerPreferenciaModo);
  const [novaArea, setNovaArea] = useState<string | null>(null);
  const ativas = dados.areas.filter((a) => a.arquivadaEm === null);
  const arquivadas = dados.areas.filter((a) => a.arquivadaEm !== null);

  return (
    <div className="ajustes">
      {aoVoltar && (
        <button type="button" className="botao-icone" onClick={aoVoltar} aria-label="Voltar">
          <IconeVoltar />
        </button>
      )}
      <h1>Ajustes</h1>

      <fieldset className="grupo">
        <legend className="rotulo">Modo</legend>
        <div className="segmentado">
          {MODOS.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={modo === m.id}
              onClick={() => {
                escolherModo(m.id);
                setModo(m.id);
              }}
            >
              {m.nome}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="dica">O modo vale só neste aparelho.</p>

      <h2 className="rotulo" id="ajustes-areas">
        Áreas
      </h2>
      <ul className="campos" aria-labelledby="ajustes-areas">
        {ativas.map((a) => (
          <li key={a.id} className="linha-area">
            <PontoArea cor={a.cor} />
            <span className="linha-area-nome">{a.nome}</span>
            {a.id === dados.areaPadraoId && <span className="etiqueta">padrão</span>}
            <button type="button" className="botao-texto" onClick={() => aoEditarArea(a.id)}>
              Editar <span className="so-leitor">{a.nome}</span>
            </button>
          </li>
        ))}
        <li className="linha-area">
          {novaArea === null ? (
            <button type="button" className="botao-texto" onClick={() => setNovaArea("")}>
              + Nova área
            </button>
          ) : (
            <form
              className="nova-area"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await aoCriarArea(novaArea, corLivre(dados.areas))) setNovaArea(null);
              }}
            >
              <input
                aria-label="Nome da nova área"
                placeholder="Ex.: Estudo"
                value={novaArea}
                onChange={(e) => setNovaArea(e.target.value)}
                // biome-ignore lint/a11y/noAutofocus: o campo aparece porque a pessoa pediu para criar
                autoFocus
              />
              <button type="submit" className="botao botao-principal">
                Criar
              </button>
              <button type="button" className="botao-texto" onClick={() => setNovaArea(null)}>
                Cancelar
              </button>
            </form>
          )}
        </li>
      </ul>

      <dl className="campos">
        <div className="campo">
          <dt>Área padrão</dt>
          <dd>
            <SeletorArea
              areas={ativas}
              valor={dados.areaPadraoId}
              aoTrocar={aoTrocarPadrao}
              rotulo="Área padrão"
              className="seletor-area-largo"
            />
            <p className="dica">Itens novos nascem aqui, em todos os aparelhos.</p>
          </dd>
        </div>
        <div className="campo">
          <dt>Arquivadas</dt>
          <dd>
            {arquivadas.length === 0 ? (
              "Nenhuma"
            ) : (
              <ul className="arquivadas">
                {arquivadas.map((a) => (
                  <li key={a.id}>
                    <PontoArea cor={a.cor} />
                    {a.nome}
                    <button type="button" className="botao-texto" onClick={() => aoDesarquivar(a.id)}>
                      Desarquivar <span className="so-leitor">{a.nome}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      </dl>
    </div>
  );
}
