import { addPluginListener, invoke } from "@tauri-apps/api/core";
import { ligarBanco } from "./banco";
import { ligarPasta } from "./pasta";

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

// ---------- S0 · ping ----------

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

// ---------- S1.1 · alarmes ----------

type Diagnostico = {
  fabricante: string;
  modelo: string;
  api: number;
  notificacoes: boolean;
  alarmesExatos: boolean;
  ignoraOtimizacaoBateria: boolean;
  volumeNotificacao: Volume;
  modoCampainha: "normal" | "vibrar" | "silencioso";
  naoPerturbe: boolean;
};

type Volume = { atual: number; max: number };

type Alarme = {
  id: string;
  quando: number;
  titulo: string;
  estado: "agendado" | "disparado" | "cancelado" | "perdido";
  disparadoEm: number | null;
};

/** Marca de erro: `chamar` devolve isto quando o comando falha (sucesso pode ser `null`). */
const FALHOU = Symbol("falhou");

const hora = (ms: number) =>
  new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function mensagem(texto: string) {
  $("#alarmes-msg").textContent = texto;
}

async function chamar<T>(comando: string, args?: Record<string, unknown>): Promise<T | typeof FALHOU> {
  try {
    return await invoke<T>(`plugin:alarmes|${comando}`, args);
  } catch (erro) {
    mensagem(`Erro em ${comando}: ${String(erro)}`);
    return FALHOU;
  }
}

async function atualizarDiagnostico() {
  const d = await chamar<Diagnostico>("diagnostico");
  if (d === FALHOU) return;
  const item = (ok: boolean, texto: string) => `<li>${ok ? "✅" : "❌"} ${texto}</li>`;
  $("#diagnostico").innerHTML =
    `<li>${d.fabricante} ${d.modelo}, API ${d.api}</li>` +
    item(d.notificacoes, "Notificações") +
    item(d.alarmesExatos, "Alarmes exatos") +
    item(d.ignoraOtimizacaoBateria, "Fora da otimização de bateria") +
    item(d.volumeNotificacao.atual > 0 && d.modoCampainha === "normal",
      `Som de lembrete: volume de notificações ${d.volumeNotificacao.atual}/${d.volumeNotificacao.max}, campainha ${d.modoCampainha}`) +
    item(!d.naoPerturbe, d.naoPerturbe ? "Não perturbe ligado" : "Não perturbe desligado");
}

async function atualizarLista() {
  const r = await chamar<{ alarmes: Alarme[] }>("listar");
  if (r === FALHOU) return;
  $("#alarmes").replaceChildren(
    ...r.alarmes.map((a) => {
      const li = document.createElement("li");
      let texto = `${a.titulo} · ${a.estado}`;
      if (a.disparadoEm !== null) {
        const atraso = Math.round((a.disparadoEm - a.quando) / 1000);
        texto += ` às ${hora(a.disparadoEm)} (atraso ${atraso} s)`;
      }
      li.textContent = texto;
      if (a.estado === "agendado") {
        const cancelar = document.createElement("button");
        cancelar.textContent = "Cancelar";
        cancelar.addEventListener("click", async () => {
          await chamar("cancelar", { payload: { id: a.id } });
          await atualizarLista();
        });
        li.append(" ", cancelar);
      }
      return li;
    }),
  );
}

async function agendar(minutos: number) {
  // Arredonda para o início do minuto: fica fácil conferir no relógio se tocou "no minuto certo".
  const quando = Math.ceil((Date.now() + minutos * 60_000) / 60_000) * 60_000;
  const titulo = `Teste +${minutos} min (previsto ${hora(quando)})`;
  // Spike: UUID v4 do navegador. No app, IDs são UUIDv7 (invariante 2).
  const r = await chamar("agendar", { payload: { id: crypto.randomUUID(), quando, titulo } });
  if (r === FALHOU) return;
  mensagem(`Agendado para ${hora(quando)}`);
  await atualizarLista();
}

// ---------- S1.2 · voz ----------

type DisponibilidadeVoz = {
  api: number;
  reconhecedor: boolean;
  noDispositivo: boolean;
  servicoPadrao: string;
  microfone: boolean;
  ptBrInstalado?: boolean;
  idiomasInstalados?: string[];
  idiomasPendentes?: string[];
  erroSuporte?: string;
};

type ResultadoVoz = {
  texto: string;
  alternativas: string[];
  confianca: number;
  motor: "padrao" | "noDispositivo";
  latenciaMs: number;
  ateProntoMs: number;
  ateParcialMs: number;
};

const medicoes: ResultadoVoz[] = [];

function vozMsg(texto: string) {
  $("#voz-msg").textContent = texto;
}

async function atualizarDisponibilidadeVoz() {
  try {
    const d = await invoke<DisponibilidadeVoz>("plugin:voz|disponibilidade");
    const item = (ok: boolean | undefined, texto: string) =>
      `<li>${ok === undefined ? "❔" : ok ? "✅" : "❌"} ${texto}</li>`;
    $("#voz-disponibilidade").innerHTML =
      item(d.reconhecedor, "Reconhecedor de voz disponível") +
      item(d.microfone, "Permissão de microfone") +
      item(d.noDispositivo, "Reconhecimento no aparelho (Android 12+)") +
      item(d.ptBrInstalado, `Pacote pt-BR no aparelho${d.erroSuporte ? ` (${d.erroSuporte})` : ""}`) +
      `<li>Serviço padrão: ${d.servicoPadrao || "—"}</li>` +
      (d.idiomasInstalados ? `<li>Idiomas instalados: ${d.idiomasInstalados.join(", ") || "nenhum"}</li>` : "") +
      (d.idiomasPendentes?.length ? `<li>Baixando: ${d.idiomasPendentes.join(", ")}</li>` : "");
  } catch (erro) {
    $("#voz-disponibilidade").innerHTML = `<li>${String(erro)}</li>`;
  }
}

function mediana(valores: number[]) {
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

function mostrarMedicoes() {
  const porMotor = (motor: ResultadoVoz["motor"]) => {
    const l = medicoes.filter((m) => m.motor === motor && m.latenciaMs >= 0).map((m) => m.latenciaMs);
    return l.length ? `${motor}: ${l.length} frases, mediana ${mediana(l)} ms, máx ${Math.max(...l)} ms` : "";
  };
  $("#voz-resumo").textContent = [porMotor("padrao"), porMotor("noDispositivo")].filter(Boolean).join(" · ");
  $("#voz-historico").replaceChildren(
    ...medicoes.map((m) => {
      const li = document.createElement("li");
      li.textContent = `"${m.texto}" · ${m.motor} · ${m.latenciaMs} ms · confiança ${m.confianca.toFixed(2)}`;
      return li;
    }),
  );
}

async function ouvir(motor: ResultadoVoz["motor"]) {
  vozMsg("");
  $("#voz-parcial").textContent = "";
  $("#voz-estado").textContent = "Iniciando…";
  try {
    const r = await invoke<ResultadoVoz>("plugin:voz|ouvir", { motor });
    $("#voz-estado").textContent = "Pronto";
    $("#voz-parcial").textContent = r.texto;
    medicoes.unshift(r);
    mostrarMedicoes();
  } catch (erro) {
    $("#voz-estado").textContent = "—";
    vozMsg(String(erro));
  }
}

async function ligarEventosVoz() {
  const nomes: Record<string, string> = {
    pronto: "🎤 Pode falar",
    falando: "🎤 Ouvindo…",
    processando: "⏳ Processando…",
  };
  try {
    await addPluginListener<{ estado: string }>("voz", "estado", (e) => {
      $("#voz-estado").textContent = nomes[e.estado] ?? e.estado;
    });
    await addPluginListener<{ texto: string }>("voz", "parcial", (e) => {
      $("#voz-parcial").textContent = e.texto;
    });
  } catch {
    // Desktop: o plugin de voz não existe.
  }
}

// ---------- S1.3 · Google Drive (desktop) ----------

type EstadoGoogle = { credenciais: boolean; conectado: boolean; obtidoEm: number | null };

type ResultadoDrive = {
  pastaId: string;
  arquivoId: string;
  arquivoNovo: boolean;
  gravado: string;
  lido: string;
  iguais: boolean;
  ms: number;
};

function googleMsg(texto: string) {
  $("#google-msg").textContent = texto;
}

function mostrarEstadoGoogle(e: EstadoGoogle) {
  const item = (ok: boolean, texto: string) => `<li>${ok ? "✅" : "❌"} ${texto}</li>`;
  let obtido = "";
  if (e.obtidoEm) {
    const dias = ((Date.now() - e.obtidoEm) / 86_400_000).toFixed(1);
    obtido = ` (token obtido em ${new Date(e.obtidoEm).toLocaleString("pt-BR")}, há ${dias} dias)`;
  }
  $("#google-estado").innerHTML =
    item(e.credenciais, "Credenciais do cliente OAuth") + item(e.conectado, `Conectado ao Google${obtido}`);
}

async function google<T>(comando: string, aguardando?: string): Promise<T | undefined> {
  googleMsg(aguardando ?? "");
  try {
    const r = await invoke<T>(comando);
    googleMsg("");
    return r;
  } catch (erro) {
    googleMsg(String(erro));
    return undefined;
  }
}

/** No Android os comandos do desktop não existem; o S1.3 vai pelo plugin google-auth. */
let googleAndroid = false;

type AutorizacaoAndroid = { autorizado: boolean; interativo: boolean; escopos: string };

async function atualizarEstadoGoogle() {
  try {
    mostrarEstadoGoogle(await invoke<EstadoGoogle>("google_estado"));
  } catch {
    googleAndroid = true;
    $("#google-sair").hidden = true;
    $("#google-estado").innerHTML =
      "<li>Android: autorização pelo Google Play Services (sem refresh token no app).</li>";
  }
}

window.addEventListener("DOMContentLoaded", () => {
  $("#google-entrar").addEventListener("click", async () => {
    if (googleAndroid) {
      const a = await google<AutorizacaoAndroid>("plugin:google-auth|autorizar", "Aguardando o Google…");
      if (a) $("#google-estado").innerHTML =
        `<li>${a.autorizado ? "✅ Autorizado" : "❌ Sem token"}${a.interativo ? " (com consentimento)" : " (silencioso)"}</li>`;
      return;
    }
    const e = await google<EstadoGoogle>("google_entrar", "Continue no navegador…");
    if (e) mostrarEstadoGoogle(e);
  });
  $("#google-sair").addEventListener("click", async () => {
    const e = await google<EstadoGoogle>("google_sair");
    if (e) mostrarEstadoGoogle(e);
  });
  $("#google-testar").addEventListener("click", async () => {
    const comando = googleAndroid ? "plugin:google-auth|drive_teste" : "google_drive_teste";
    const r = await google<ResultadoDrive & { lidoAntes?: string; pastaNova?: boolean }>(comando, "Falando com o Drive…");
    if (!r) return;
    $("#google-resultado").textContent =
      `${r.iguais ? "✅ Lido igual ao gravado" : "❌ Lido diferente do gravado"} (${r.ms} ms)\n` +
      (r.pastaNova === undefined ? "" : `Pasta ${r.pastaNova ? "criada agora" : "já existia"}\n`) +
      `Arquivo ${r.arquivoNovo ? "criado" : "atualizado"}: ${r.arquivoId}\n` +
      (r.lidoAntes ? `Antes:   ${r.lidoAntes}\n` : "") +
      `Gravado: ${r.gravado}\nLido:    ${r.lido}`;
  });
  atualizarEstadoGoogle();
});

window.addEventListener("DOMContentLoaded", () => {
  const saida = $("#ping-resultado");
  $("#ping").addEventListener("click", () => ping(saida));

  $("#pedir-notificacoes").addEventListener("click", async () => {
    await chamar("pedir_notificacoes");
    await atualizarDiagnostico();
  });
  $("#ajuste-bateria").addEventListener("click", () => chamar("abrir_ajuste_bateria"));
  $("#ajuste-alarmes").addEventListener("click", () => chamar("abrir_ajuste_alarmes"));
  $("#atualizar").addEventListener("click", atualizarLista);
  document.querySelectorAll<HTMLButtonElement>("button[data-minutos]").forEach((b) =>
    b.addEventListener("click", () => agendar(Number(b.dataset.minutos))),
  );

  // Ao voltar dos Ajustes do sistema, o diagnóstico e a lista podem ter mudado.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      atualizarDiagnostico();
      atualizarLista();
    }
  });

  atualizarDiagnostico();
  atualizarLista();

  $("#voz-microfone").addEventListener("click", async () => {
    try {
      await invoke("plugin:voz|request_permissions", { permissions: ["microfone"] });
    } catch (erro) {
      vozMsg(String(erro));
    }
    await atualizarDisponibilidadeVoz();
  });
  $("#voz-baixar").addEventListener("click", async () => {
    try {
      await invoke("plugin:voz|baixar_pacote");
      vozMsg("Download pedido ao sistema. Confira de novo em alguns minutos.");
    } catch (erro) {
      vozMsg(String(erro));
    }
  });
  $("#voz-ouvir-padrao").addEventListener("click", () => ouvir("padrao"));
  $("#voz-ouvir-dispositivo").addEventListener("click", () => ouvir("noDispositivo"));
  $("#voz-parar").addEventListener("click", () => invoke("plugin:voz|parar").catch(() => {}));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") atualizarDisponibilidadeVoz();
  });

  ligarEventosVoz();
  atualizarDisponibilidadeVoz();

  ligarBanco();
  ligarPasta();
});
