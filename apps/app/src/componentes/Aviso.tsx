// Aviso temporário no rodapé ("Concluída · Desfazer", "Salvo em Pessoal · Ver"). O aviso de
// conclusão também tem "+ nota" (T2.13): abre um campo curto e, enquanto ele está aberto, o
// aviso não some sozinho. Cancelar volta para o aviso, que ainda tem o "Desfazer".

import { TAMANHO_MAXIMO_NOTA } from "@prancheta/dominio";
import { useEffect, useState } from "react";
import type { DadosAviso } from "./avisos";

const DURACAO_MS = 6000;

interface Props {
  aviso: DadosAviso | undefined;
  aoFechar: () => void;
  /** A cada mudança no campo da nota; `null` quando ele fecha sem guardar. */
  aoRascunhar: (texto: string | null) => void;
  aoGuardar: (texto: string) => void;
}

export function Aviso({ aviso, ...acoes }: Props) {
  return (
    <div className="aviso-lugar" aria-live="polite">
      {aviso && <CorpoAviso key={aviso.id} aviso={aviso} {...acoes} />}
    </div>
  );
}

/** Várias linhas, como no detalhe: um `<input>` juntaria as linhas de uma nota que já existe. */
export function CampoNota(p: {
  valor: string;
  aoMudar: (texto: string) => void;
  aoCancelar: () => void;
  aoGuardar: () => void;
}) {
  return (
    <form
      className="aviso aviso-nota"
      onSubmit={(e) => {
        e.preventDefault();
        p.aoGuardar();
      }}
    >
      <label className="so-leitor" htmlFor="aviso-nota">
        Nota desta conclusão
      </label>
      <textarea
        id="aviso-nota"
        className="campo-texto"
        rows={p.valor.includes("\n") ? 3 : 1}
        value={p.valor}
        maxLength={TAMANHO_MAXIMO_NOTA}
        placeholder="Como foi? O que lembrar da próxima vez?"
        enterKeyHint="done"
        // O campo só aparece porque a pessoa tocou em "+ nota".
        // biome-ignore lint/a11y/noAutofocus: foco no campo que acabou de ser pedido
        autoFocus
        onChange={(e) => p.aoMudar(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") p.aoCancelar();
          // Enter guarda; Shift+Enter quebra a linha. No meio de uma composição, Enter é do teclado.
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            p.aoGuardar();
          }
        }}
      />
      <button type="button" className="botao-texto" onClick={p.aoCancelar}>
        Cancelar
      </button>
      <button type="submit" className="botao-texto">
        Guardar
      </button>
    </form>
  );
}

function CorpoAviso({ aviso, aoFechar, aoRascunhar, aoGuardar }: Props & { aviso: DadosAviso }) {
  const [nota, setNota] = useState<string | null>(null);
  const escrevendo = nota !== null;
  const mudarNota = (texto: string | null) => {
    setNota(texto);
    aoRascunhar(texto);
  };

  useEffect(() => {
    if (escrevendo) return;
    const t = setTimeout(aoFechar, DURACAO_MS);
    return () => clearTimeout(t);
  }, [escrevendo, aoFechar]);

  if (escrevendo && aviso.nota) {
    return (
      <CampoNota
        valor={nota}
        aoMudar={mudarNota}
        aoCancelar={() => mudarNota(null)}
        // Se não gravou, o erro aparece no topo e o texto continua no campo.
        aoGuardar={() => aoGuardar(nota)}
      />
    );
  }

  return (
    <div className="aviso">
      <span>{aviso.texto}</span>
      {aviso.nota && (
        <button type="button" className="botao-texto" onClick={() => mudarNota(aviso.nota?.inicial ?? "")}>
          {aviso.nota.inicial ? "Ver nota" : "+ nota"}
        </button>
      )}
      {aviso.acoes?.map((acao) => (
        <button
          key={acao.rotulo}
          type="button"
          className="botao-texto"
          onClick={() => {
            acao.fazer();
            aoFechar();
          }}
        >
          {acao.rotulo}
        </button>
      ))}
    </div>
  );
}
