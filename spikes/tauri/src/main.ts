import { invoke } from "@tauri-apps/api/core";

type PingResponse = { value?: string };

async function ping(saida: HTMLElement) {
  const inicio = performance.now();
  try {
    const resposta = await invoke<PingResponse>("plugin:ping|ping", {
      payload: { value: "ping" },
    });
    const ms = (performance.now() - inicio).toFixed(1);
    saida.textContent = `${resposta.value ?? "(sem valor)"}\n${ms} ms`;
  } catch (erro) {
    saida.textContent = `Erro: ${String(erro)}`;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  const saida = document.querySelector<HTMLElement>("#ping-resultado")!;
  document.querySelector("#ping")?.addEventListener("click", () => ping(saida));
});
