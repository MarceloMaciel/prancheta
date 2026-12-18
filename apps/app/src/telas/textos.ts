// Textos que dependem de número, área e filtro, comuns às telas.

import type { Area, FiltroArea, Quando } from "@prancheta/dominio";

export const NOMES_QUANDO: Record<Quando, string> = {
  hoje: "Hoje",
  semana: "Esta semana",
  algum_dia: "Algum dia",
};

export function plural(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

/**
 * Resumo do topo da tela. Com filtro, diz quantas o filtro esconde: "3 em Trabalho. Mais 7 nas
 * outras áreas." Assim nada parece sumido (§3.5).
 */
export function resumoDoFiltro(
  visiveis: number,
  escondidas: number,
  filtro: FiltroArea,
  areas: readonly Area[],
  palavras: { um: string; varios: string; semFiltro: string },
): string {
  if (filtro.tipo === "tudo")
    return `${plural(visiveis, palavras.um, palavras.varios)}. ${palavras.semFiltro}`;
  const nome = areas.find((a) => a.id === filtro.areaId)?.nome ?? "";
  const resto = escondidas > 0 ? ` Mais ${escondidas} nas outras áreas.` : "";
  return `${plural(visiveis, palavras.um, palavras.varios)} em ${nome}.${resto}`;
}
