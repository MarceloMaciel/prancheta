import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { contarPalavras, conteudoGrande, extensoes, Medidor } from "./comum";

const inicioMontagem = performance.now();

function Pagina() {
  const [, redesenhar] = useState(0);
  const medidor = useMemo(() => new Medidor(() => redesenhar((n) => n + 1)), []);
  const [montagemMs, setMontagemMs] = useState<number | null>(null);
  const [palavras, setPalavras] = useState(0);
  const ligado = useRef(false);

  const editor = useEditor({
    extensions: extensoes,
    content: conteudoGrande(),
    // Sem isto, o @tiptap/react redesenha o componente a cada transação.
    shouldRerenderOnTransaction: false,
    immediatelyRender: true,
    onCreate: ({ editor }) => {
      setMontagemMs(performance.now() - inicioMontagem);
      setPalavras(contarPalavras(editor.getText()));
    },
    onUpdate: () => medidor.aposAtualizar(),
  });

  useEffect(() => {
    if (!editor || ligado.current) return;
    ligado.current = true;
    medidor.ligar(editor.view.dom);
  }, [editor, medidor]);

  if (!editor) return null;
  return (
    <main>
      <p>
        <a href="index.html">← voltar</a>
      </p>
      <h1>S1.6 · TipTap em React</h1>
      <p>
        {palavras} palavras · montado em {montagemMs?.toFixed(0) ?? "…"} ms
      </p>
      <p className="botoes">
        <button onClick={() => editor.chain().focus(Math.floor(editor.state.doc.content.size / 2)).scrollIntoView().run()}>
          Ir para o meio
        </button>
        <button onClick={() => editor.chain().focus("end").scrollIntoView().run()}>Ir para o fim</button>
        <button onClick={() => editor.chain().focus().toggleTaskList().run()}>Checklist</button>
        <button onClick={() => medidor.zerar()}>Zerar medição</button>
      </p>
      <p className="medicao">{medidor.resumo()}</p>
      <EditorContent editor={editor} className="editor" />
    </main>
  );
}

createRoot(document.getElementById("app")!).render(<Pagina />);
