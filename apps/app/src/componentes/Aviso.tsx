// Aviso temporário no rodapé ("Concluída · Desfazer", "Salvo em Pessoal · Ver"). O aviso de
// conclusão também tem "+ nota" (T2.13): abre um campo curto e, enquanto ele está aberto, o
// aviso não some sozinho.

import { TAMANHO_MAXIMO_NOTA } from "@prancheta/dominio";
import { useEffect, useState } from "react";

export interface DadosAviso {
  id: number;
  texto: string;
  acao?: { rotulo: string; fazer: () => void };
  /** "+ nota" da conclusão: texto que já existe e como gravar (resolve `true` se gravou). */
  nota?: { inicial: string; salvar: (texto: string) => Promise<boolean> };
}

const DURACAO_MS = 6000;

export function Aviso({ aviso, aoFechar }: { aviso: DadosAviso | undefined; aoFechar: () => void }) {
  return (
    <div className="aviso-lugar" aria-live="polite">
      {aviso && <CorpoAviso key={aviso.id} aviso={aviso} aoFechar={aoFechar} />}
    </div>
  );
}

function CorpoAviso({ aviso, aoFechar }: { aviso: DadosAviso; aoFechar: () => void }) {
  const [nota, setNota] = useState<string | null>(null);
  const escrevendo = nota !== null;

  useEffect(() => {
    if (escrevendo) return;
    const t = setTimeout(aoFechar, DURACAO_MS);
    return () => clearTimeout(t);
  }, [escrevendo, aoFechar]);

  if (escrevendo && aviso.nota) {
    const salvar = aviso.nota.salvar;
    return (
      <form
        className="aviso aviso-nota"
        onSubmit={(e) => {
          e.preventDefault();
          // Se não gravou, o erro aparece no topo e o texto continua no campo.
          void salvar(nota).then((ok) => ok && aoFechar());
        }}
      >
        <label className="so-leitor" htmlFor="aviso-nota">
          Nota desta conclusão
        </label>
        <input
          id="aviso-nota"
          className="campo-texto"
          value={nota}
          maxLength={TAMANHO_MAXIMO_NOTA}
          placeholder="Como foi? O que lembrar da próxima vez?"
          // O campo só aparece porque a pessoa tocou em "+ nota".
          // biome-ignore lint/a11y/noAutofocus: foco no campo que acabou de ser pedido
          autoFocus
          onChange={(e) => setNota(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && aoFechar()}
        />
        <button type="button" className="botao-texto" onClick={aoFechar}>
          Cancelar
        </button>
        <button type="submit" className="botao-texto">
          Guardar
        </button>
      </form>
    );
  }

  return (
    <div className="aviso">
      <span>{aviso.texto}</span>
      {aviso.nota && (
        <button type="button" className="botao-texto" onClick={() => setNota(aviso.nota?.inicial ?? "")}>
          {aviso.nota.inicial ? "Ver nota" : "+ nota"}
        </button>
      )}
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
  );
}
