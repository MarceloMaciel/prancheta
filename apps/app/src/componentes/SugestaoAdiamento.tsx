// Sugestão gentil de adiamento (T2.9, arquitetura §3.4): a partir do 3º adiamento, em vez de só
// adiar, o app oferece quebrar em partes, mover para Algum dia ou apagar. "Só adiar" continua
// valendo, sem sermão: adiar não é falha.

import { useState } from "react";

interface Props {
  titulo: string;
  /** Quantos adiamentos já houve (este será o próximo). */
  adiamentos: number;
  /** Texto do "só adiar": "Só adiar para amanhã". */
  rotuloAdiar: string;
  aoQuebrar: (texto: string) => Promise<boolean>;
  aoMoverAlgumDia: () => void;
  aoApagar: () => void;
  aoAdiar: () => void;
  aoFechar: () => void;
}

export function SugestaoAdiamento(p: Props) {
  const [quebrando, setQuebrando] = useState(false);
  const [partes, setPartes] = useState("");

  return (
    <section className="cartao sugestao-adiamento" aria-labelledby="sugestao-titulo">
      <h2 id="sugestao-titulo" className="rotulo">
        Já são {p.adiamentos} adiamentos
      </h2>
      <p>Tudo bem. Às vezes a tarefa está grande demais, ou não é para agora. Quer tentar outro caminho?</p>

      {quebrando ? (
        <div className="editor-campos">
          <label className="rotulo" htmlFor="sugestao-partes">
            Uma parte por linha
          </label>
          <textarea
            id="sugestao-partes"
            className="campo-texto"
            rows={4}
            value={partes}
            placeholder={`Primeiro passo de "${p.titulo}"…`}
            onChange={(e) => setPartes(e.target.value)}
          />
          <div className="detalhe-acoes">
            <button type="button" className="botao botao-contorno" onClick={() => setQuebrando(false)}>
              Voltar
            </button>
            <button
              type="button"
              className="botao botao-principal"
              disabled={partes.trim() === ""}
              onClick={() => void p.aoQuebrar(partes)}
            >
              Quebrar
            </button>
          </div>
        </div>
      ) : (
        <div className="sugestao-opcoes">
          <button type="button" className="botao botao-contorno" onClick={() => setQuebrando(true)}>
            Quebrar em partes
          </button>
          <button type="button" className="botao botao-contorno" onClick={p.aoMoverAlgumDia}>
            Mover para Algum dia
          </button>
          <button type="button" className="botao botao-contorno" onClick={p.aoApagar}>
            Apagar
          </button>
          <button type="button" className="botao botao-contorno" onClick={p.aoAdiar}>
            {p.rotuloAdiar}
          </button>
          <button type="button" className="botao-texto" onClick={p.aoFechar}>
            Deixar como está
          </button>
        </div>
      )}
    </section>
  );
}
