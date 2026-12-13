<script lang="ts">
  // TipTap não tem binding oficial para Svelte: usa o @tiptap/core direto, montado num elemento.
  import { Editor } from "@tiptap/core";
  import { onDestroy, onMount } from "svelte";
  import { contarPalavras, conteudoGrande, extensoes, Medidor } from "./comum";

  let { inicioMontagem }: { inicioMontagem: number } = $props();

  let elemento: HTMLDivElement;
  let editor: Editor | undefined = $state();
  let montagemMs: number | null = $state(null);
  let palavras = $state(0);
  let resumo = $state("digite para medir");

  const medidor = new Medidor(() => (resumo = medidor.resumo()));

  onMount(() => {
    const e = new Editor({
      element: elemento,
      extensions: extensoes,
      content: conteudoGrande(),
      onUpdate: () => medidor.aposAtualizar(),
    });
    medidor.ligar(e.view.dom);
    montagemMs = performance.now() - inicioMontagem;
    palavras = contarPalavras(e.getText());
    editor = e;
  });

  onDestroy(() => editor?.destroy());
</script>

<main>
  <p><a href="index.html">← voltar</a></p>
  <h1>S1.6 · TipTap em Svelte</h1>
  <p>{palavras} palavras · montado em {montagemMs?.toFixed(0) ?? "…"} ms</p>
  <p class="botoes">
    <button onclick={() => editor?.chain().focus(Math.floor(editor.state.doc.content.size / 2)).scrollIntoView().run()}>
      Ir para o meio
    </button>
    <button onclick={() => editor?.chain().focus("end").scrollIntoView().run()}>Ir para o fim</button>
    <button onclick={() => editor?.chain().focus().toggleTaskList().run()}>Checklist</button>
    <button onclick={() => medidor.zerar()}>Zerar medição</button>
  </p>
  <p class="medicao">{resumo}</p>
  <div class="editor" bind:this={elemento}></div>
</main>
