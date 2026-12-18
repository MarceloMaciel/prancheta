// Editar área (T2.12): nome, cor (lista fechada `cor.area.*`), apelidos e arquivar.
// A área padrão não arquiva: antes, escolhe-se outra padrão (a regra está no domínio).

import { type Area, CORES_AREA, type EdicaoArea } from "@prancheta/dominio";
import { type CSSProperties, useEffect, useState } from "react";
import { IconeMarca, IconeVoltar } from "../componentes/Icones";
import { corDaArea } from "../componentes/MarcadorArea";

interface Props {
  area: Area;
  ehPadrao: boolean;
  aoVoltar: () => void;
  aoEditar: (mudancas: EdicaoArea) => void;
  aoArquivar: () => void;
  aoDesarquivar: () => void;
}

export function EditarArea({ area, ehPadrao, aoVoltar, aoEditar, aoArquivar, aoDesarquivar }: Props) {
  const [nome, setNome] = useState(area.nome);
  const [apelido, setApelido] = useState("");
  useEffect(() => setNome(area.nome), [area.nome]);

  const adicionarApelido = () => {
    if (apelido.trim() === "") return;
    aoEditar({ apelidos: [...area.apelidos, apelido] });
    setApelido("");
  };

  return (
    <div className="ajustes">
      <button type="button" className="botao-icone" onClick={aoVoltar} aria-label="Voltar para Ajustes">
        <IconeVoltar />
      </button>
      <h1>{area.nome}</h1>

      <label className="rotulo" htmlFor="area-nome">
        Nome
      </label>
      <input
        id="area-nome"
        className="campo-texto"
        value={nome}
        onChange={(e) => setNome(e.target.value)}
        onBlur={() => (nome.trim() === "" ? setNome(area.nome) : nome !== area.nome && aoEditar({ nome }))}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />

      <p className="rotulo" id="area-cor">
        Cor
      </p>
      <div className="cores" role="radiogroup" aria-labelledby="area-cor">
        {CORES_AREA.map((cor, i) => (
          // biome-ignore lint/a11y/useSemanticElements: amostra de cor com rótulo; um input radio não desenha a cor
          <button
            key={cor}
            type="button"
            role="radio"
            aria-checked={area.cor === cor}
            aria-label={`Cor ${i + 1}`}
            className="amostra-cor"
            style={{ "--cor-da-area": corDaArea(cor) } as CSSProperties}
            onClick={() => aoEditar({ cor })}
          >
            {area.cor === cor && <IconeMarca />}
          </button>
        ))}
      </div>
      <p className="dica">A cor sempre aparece junto do nome.</p>

      <p className="rotulo" id="area-apelidos">
        Apelidos
      </p>
      <ul className="apelidos" aria-labelledby="area-apelidos">
        {area.apelidos.map((a) => (
          <li key={a} className="chip">
            {a}
            <button
              type="button"
              className="botao-texto"
              aria-label={`Tirar o apelido ${a}`}
              onClick={() => aoEditar({ apelidos: area.apelidos.filter((x) => x !== a) })}
            >
              ×
            </button>
          </li>
        ))}
        <li>
          <input
            className="chip chip-novo"
            aria-label="Novo apelido"
            placeholder="+ apelido"
            value={apelido}
            onChange={(e) => setApelido(e.target.value)}
            onBlur={adicionarApelido}
            onKeyDown={(e) => e.key === "Enter" && adicionarApelido()}
          />
        </li>
      </ul>
      <p className="dica">
        Digite "#{area.apelidos[0] ?? area.nome.toLowerCase()} ligar pro encanador" e a tarefa vem para{" "}
        {area.nome} (quando a captura com texto chegar).
      </p>

      <section className="cartao">
        <h2>{area.arquivadaEm === null ? "Arquivar área" : "Área arquivada"}</h2>
        {area.arquivadaEm !== null ? (
          <>
            <p>Os itens dela estão escondidos de todos os filtros. Desarquivar traz tudo de volta.</p>
            <button type="button" className="botao botao-contorno" onClick={aoDesarquivar}>
              Desarquivar
            </button>
          </>
        ) : ehPadrao ? (
          <>
            <p>
              Esta é a área padrão. Para arquivá-la, escolha antes outra área padrão. Arquivar esconde os
              itens sem apagar nada.
            </p>
            <button type="button" className="botao-texto" onClick={aoVoltar}>
              Escolher outra área padrão
            </button>
          </>
        ) : (
          <>
            <p>Arquivar esconde os itens desta área de todos os filtros, sem apagar nada.</p>
            <button type="button" className="botao botao-contorno" onClick={aoArquivar}>
              Arquivar
            </button>
          </>
        )}
      </section>
    </div>
  );
}
