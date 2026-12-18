// Caixa de entrada (T2.2): o que foi jogado lá sem decidir nada. Um toque tira da Caixa para Hoje,
// Esta semana ou Algum dia.

import { areaDeExibicao, caixaDeEntrada, filtrarPorArea, QUANDO, type Quando } from "@prancheta/dominio";
import { MarcadorArea } from "../componentes/MarcadorArea";
import type { Dados } from "../dados/useDados";
import { NOMES_QUANDO, resumoDoFiltro } from "./textos";

interface Props {
  dados: Dados;
  aoAbrir: (id: string) => void;
  aoOrganizar: (id: string, quando: Quando) => void;
}

export function CaixaDeEntrada({ dados, aoAbrir, aoOrganizar }: Props) {
  const { visiveis, escondidas } = filtrarPorArea(
    caixaDeEntrada(dados.tarefas),
    dados.filtro,
    dados.areas,
    dados.areaPadraoId,
  );

  return (
    <>
      <h1>Caixa de entrada</h1>
      <p className="resumo">
        {resumoDoFiltro(visiveis.length, escondidas, dados.filtro, dados.areas, {
          um: "coisa guardada",
          varios: "coisas guardadas",
          semFiltro: "Organize quando quiser.",
        })}
      </p>
      {visiveis.length === 0 ? (
        <p className="vazio">Caixa vazia. Quando algo vier à cabeça, é só capturar aqui embaixo.</p>
      ) : (
        <ul className="lista lista-cartoes">
          {visiveis.map((t) => (
            <li key={t.id} className="cartao-entrada">
              <MarcadorArea area={areaDeExibicao(t.areaId, dados.areas, dados.areaPadraoId)} />
              <button type="button" className="cartao-entrada-titulo" onClick={() => aoAbrir(t.id)}>
                {t.titulo}
              </button>
              <fieldset className="grupo cartao-entrada-acoes">
                <legend className="so-leitor">Organizar: {t.titulo}</legend>
                {QUANDO.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="botao botao-contorno"
                    onClick={() => aoOrganizar(t.id, q)}
                  >
                    {NOMES_QUANDO[q]}
                  </button>
                ))}
              </fieldset>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
