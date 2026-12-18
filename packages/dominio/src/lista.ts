// Listas de tarefas (T2.2, T2.3, T2.12): Caixa de entrada, grupos por "quando", filtro de área e
// reordenação. Funções puras sobre as tarefas já lidas; a interface só desenha o resultado.

import { estaAdiada } from "./adiamento";
import { type Area, areaDeExibicao, type FiltroArea, passaNoFiltro } from "./area";
import { type ChaveOrdem, chaveEntre } from "./ordem";
import type { DataLocal } from "./recorrencia";
import type { Quando, Tarefa } from "./tarefa";
import type { Uuid } from "./uuid";

/**
 * Caixa de entrada (T2.2): tarefa sem `quando`, sem prazo e sem repetição. Não há campo próprio:
 * qualquer decisão (quando, prazo ou repetição) tira a tarefa da Caixa. Uma repetição que não
 * passa na validação também conta como decisão, para a tarefa não voltar sozinha para a Caixa.
 */
export function naCaixaDeEntrada(tarefa: Tarefa): boolean {
  return (
    tarefa.quando === null &&
    tarefa.prazo === null &&
    (tarefa.recorrencia === null || tarefa.recorrencia === undefined)
  );
}

/** Onde a tarefa aparece na tela Tarefas. `sem_quando`: tem prazo ou repetição, mas não "quando". */
export type GrupoTarefas = Quando | "sem_quando";

export const GRUPOS_TAREFAS: readonly GrupoTarefas[] = ["hoje", "semana", "algum_dia", "sem_quando"];

/** Aparece nas listas: não apagada e não concluída (a concluída fica no "Desfazer" do aviso). */
export function pendente(tarefa: Tarefa): boolean {
  return tarefa.apagadoEm === null && tarefa.concluidaEm === null;
}

export interface TarefasFiltradas {
  visiveis: Tarefa[];
  /** Quantas o filtro esconde (só de áreas ativas: as de área arquivada não contam em lugar nenhum). */
  escondidas: number;
}

/** Aplica o filtro de área mantendo a ordem. */
export function filtrarPorArea(
  tarefas: readonly Tarefa[],
  filtro: FiltroArea,
  areas: readonly Area[],
  areaPadraoId: Uuid,
): TarefasFiltradas {
  const visiveis: Tarefa[] = [];
  let escondidas = 0;
  for (const t of tarefas) {
    if (passaNoFiltro(t.areaId, filtro, areas, areaPadraoId)) visiveis.push(t);
    else if (areaDeExibicao(t.areaId, areas, areaPadraoId)) escondidas++;
  }
  return { visiveis, escondidas };
}

/**
 * Filtro que vale de fato: se a área escolhida foi arquivada (ou ainda não chegou pela sync),
 * vale Tudo, para nada parecer sumido.
 */
export function filtroEfetivo(filtro: FiltroArea, areas: readonly Area[]): FiltroArea {
  if (filtro.tipo === "tudo") return filtro;
  const area = areas.find((a) => a.id === filtro.areaId);
  return area && area.arquivadaEm === null ? filtro : { tipo: "tudo" };
}

/** Lê o filtro guardado (texto JSON); qualquer coisa estranha vira Tudo. */
export function filtroDeTexto(texto: string | undefined): FiltroArea {
  if (!texto) return { tipo: "tudo" };
  try {
    const valor: unknown = JSON.parse(texto);
    if (
      typeof valor === "object" &&
      valor !== null &&
      "tipo" in valor &&
      valor.tipo === "area" &&
      "areaId" in valor &&
      typeof valor.areaId === "string"
    ) {
      return { tipo: "area", areaId: valor.areaId };
    }
  } catch {
    // texto corrompido: vale Tudo
  }
  return { tipo: "tudo" };
}

/**
 * Separa as tarefas pendentes fora da Caixa nos grupos da tela Tarefas, mantendo a ordem. As
 * adiadas (T2.9) ficam de fora até o dia em que voltam; `adiadas` diz quantas, para o resumo.
 */
export function agruparPorQuando(
  tarefas: readonly Tarefa[],
  hoje: DataLocal,
): Record<GrupoTarefas, Tarefa[]> & { adiadas: number } {
  const grupos = { hoje: [], semana: [], algum_dia: [], sem_quando: [], adiadas: 0 } as Record<
    GrupoTarefas,
    Tarefa[]
  > & { adiadas: number };
  for (const t of tarefas) {
    if (!pendente(t) || naCaixaDeEntrada(t)) continue;
    if (estaAdiada(t, hoje)) grupos.adiadas++;
    else grupos[t.quando ?? "sem_quando"].push(t);
  }
  return grupos;
}

/** Tarefas pendentes da Caixa de entrada, na ordem. */
export function caixaDeEntrada(tarefas: readonly Tarefa[]): Tarefa[] {
  return tarefas.filter((t) => pendente(t) && naCaixaDeEntrada(t));
}

/**
 * Nova chave de ordem para levar o item da posição `de` para a posição `para` da lista mostrada.
 * Só os vizinhos na lista mostrada importam: os grupos e o filtro são recortes da mesma ordem global.
 * Se o de cima e o de baixo tiverem a mesma chave (dois aparelhos criaram juntos), o item vai logo
 * depois dos iguais: não há chave entre duas iguais.
 */
export function chaveParaMover(
  lista: readonly { ordem: ChaveOrdem }[],
  de: number,
  para: number,
): ChaveOrdem {
  if (de < 0 || de >= lista.length || para < 0 || para >= lista.length) {
    throw new RangeError(`posição fora da lista: ${de} → ${para}`);
  }
  const resto = lista.filter((_, i) => i !== de);
  const antes = resto[para - 1]?.ordem ?? null;
  if (antes === null) return chaveEntre(null, resto[0]?.ordem ?? null);
  // Primeira chave depois da posição que seja maior que a de cima (pula as iguais).
  const depois = resto.slice(para).find((t) => t.ordem > antes)?.ordem ?? null;
  return chaveEntre(antes, depois);
}
