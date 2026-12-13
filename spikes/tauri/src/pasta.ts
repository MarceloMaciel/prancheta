// ---------- S1.5 · Pasta no Android (SAF) ----------
//
// Mesma forma do `ProvedorArmazenamento` (arquitetura §5.3): listar, ler, escrever, apagar,
// com caminhos relativos à pasta escolhida. Bytes viajam em base64 pela ponte do Tauri.

import { invoke } from "@tauri-apps/api/core";

type EstadoPasta = {
  escolhida: boolean;
  permissoesGuardadas: number;
  uri?: string;
  nome?: string;
  permissaoPersistente?: boolean;
  acessivel?: boolean;
  itensNaRaiz?: number;
  erro?: string;
};

type Entrada = { nome: string; pasta: boolean; tamanho: number; modificadoEm: number };

type Carga = {
  escritos: number;
  msEscrever: number;
  msPorArquivo: number;
  totalNaPasta: number;
  msListar: number;
};

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

const ARQUIVO_TESTE = "prancheta-spike/teste-s1.5.bin";

function msg(texto: string) {
  $("#saf-msg").textContent = texto;
}

async function saf<T>(comando: string, args?: Record<string, unknown>): Promise<T | undefined> {
  try {
    return await invoke<T>(`plugin:saf|${comando}`, args);
  } catch (erro) {
    msg(`Erro em ${comando}: ${String(erro)}`);
    return undefined;
  }
}

const paraBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const deBase64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

function mostrarEstado(e: EstadoPasta) {
  const item = (ok: boolean | undefined, texto: string) => `<li>${ok ? "✅" : "❌"} ${texto}</li>`;
  $("#saf-estado").innerHTML = e.escolhida
    ? item(true, `Pasta: ${e.nome ?? "?"}`) +
      item(e.permissaoPersistente, "Permissão persistente (leitura e escrita)") +
      item(e.acessivel, e.acessivel ? `Acessível (${e.itensNaRaiz} itens na raiz)` : `Inacessível (${e.erro})`) +
      `<li>Permissões guardadas pelo app: ${e.permissoesGuardadas}</li>`
    : item(false, "Nenhuma pasta escolhida");
}

async function atualizarEstado() {
  try {
    mostrarEstado(await invoke<EstadoPasta>("plugin:saf|estado"));
  } catch {
    $("#saf-estado").innerHTML = "<li>Desktop: SAF só existe no Android.</li>";
  }
}

/** Grava um texto com data, lê de volta e compara os bytes. */
async function gravarELer() {
  const texto = `Prancheta S1.5 · ${new Date().toLocaleString("pt-BR")} · ç ã é 🙂`;
  const bytes = new TextEncoder().encode(texto);
  const inicio = performance.now();
  const gravado = await saf<{ criado: boolean; nomeGravado: string | null }>("escrever", {
    caminho: ARQUIVO_TESTE,
    dados: paraBase64(bytes),
  });
  if (!gravado) return;
  const lido = await saf<{ dados: string }>("ler", { caminho: ARQUIVO_TESTE });
  if (!lido) return;
  const ms = (performance.now() - inicio).toFixed(0);
  const devolvido = new TextDecoder().decode(deBase64(lido.dados));
  $("#saf-resultado").textContent =
    `${devolvido === texto ? "✅ Lido igual ao gravado" : "❌ Lido diferente do gravado"} (${ms} ms)\n` +
    `Arquivo ${gravado.criado ? "criado" : "sobrescrito"} como "${gravado.nomeGravado}"\n` +
    `Gravado: ${texto}\nLido:    ${devolvido}`;
  msg("");
  await listar("prancheta-spike");
}

async function listar(caminho: string) {
  const r = await saf<{ entradas: Entrada[]; ms: number }>("listar", { caminho });
  if (!r) return;
  $("#saf-lista-titulo").textContent = `${caminho || "(raiz)"}: ${r.entradas.length} itens em ${r.ms} ms`;
  $("#saf-lista").replaceChildren(
    ...r.entradas.slice(0, 30).map((e) => {
      const li = document.createElement("li");
      li.textContent = e.pasta ? `📁 ${e.nome}` : `${e.nome} · ${e.tamanho} B`;
      return li;
    }),
  );
}

async function apagarTeste() {
  const r = await saf<{ apagou: boolean }>("apagar", { caminho: ARQUIVO_TESTE });
  if (!r) return;
  msg(r.apagou ? "Arquivo de teste apagado" : "Arquivo de teste não existia");
  await listar("prancheta-spike");
}

async function carga(quantidade: number) {
  msg(`Gravando ${quantidade} arquivos…`);
  const r = await saf<Carga>("carga", { quantidade });
  if (!r) return;
  msg(
    `${r.escritos} arquivos em ${r.msEscrever} ms (${r.msPorArquivo.toFixed(1)} ms cada) · ` +
      `listar ${r.totalNaPasta} arquivos: ${r.msListar} ms`,
  );
  await listar("carga");
}

export function ligarPasta() {
  $("#saf-escolher").addEventListener("click", async () => {
    const e = await saf<EstadoPasta>("escolher_pasta");
    if (e) mostrarEstado(e);
  });
  $("#saf-testar").addEventListener("click", gravarELer);
  $("#saf-listar").addEventListener("click", () => listar(""));
  $("#saf-apagar").addEventListener("click", apagarTeste);
  document.querySelectorAll<HTMLButtonElement>("button[data-carga]").forEach((b) =>
    b.addEventListener("click", () => carga(Number(b.dataset.carga))),
  );
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") atualizarEstado();
  });
  atualizarEstado();
}
