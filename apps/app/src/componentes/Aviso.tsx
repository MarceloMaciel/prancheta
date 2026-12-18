// Aviso temporário no rodapé ("Concluída · Desfazer", "Salvo em Pessoal · Ver").

import { useEffect } from "react";

export interface DadosAviso {
  id: number;
  texto: string;
  acao?: { rotulo: string; fazer: () => void };
}

const DURACAO_MS = 6000;

export function Aviso({ aviso, aoFechar }: { aviso: DadosAviso | undefined; aoFechar: () => void }) {
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(aoFechar, DURACAO_MS);
    return () => clearTimeout(t);
  }, [aviso, aoFechar]);

  return (
    <div className="aviso-lugar" aria-live="polite">
      {aviso && (
        <div className="aviso" key={aviso.id}>
          <span>{aviso.texto}</span>
          {aviso.acao && (
            <button
              type="button"
              className="botao-texto"
              onClick={() => {
                aviso.acao?.fazer();
                aoFechar();
              }}
            >
              {aviso.acao.rotulo}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
