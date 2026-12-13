import { mount } from "svelte";
import EditorSvelte from "./EditorSvelte.svelte";

const inicioMontagem = performance.now();
mount(EditorSvelte, { target: document.getElementById("app")!, props: { inicioMontagem } });
