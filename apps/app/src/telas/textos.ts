// Textos que dependem de número, área e filtro, comuns às telas.

import {
  type Area,
  type DataLocal,
  descreverPrazo,
  ehDataLocal,
  type FiltroArea,
  type Ocorrencia,
  type Quando,
  type SituacaoRecorrencia,
  situacaoDaRecorrencia,
  type Tarefa,
  ultimaConclusao,
} from "@prancheta/dominio";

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

/** Complemento do resumo com o filtro de tag ligado (T2.10): diz quantas ele esconde. */
export function resumoDaTag(tag: string, escondidas: number): string {
  return `Só com #${tag}${escondidas > 0 ? `; mais ${escondidas} sem essa tag` : ""}.`;
}

/** "3/5 nesta semana" */
export function textoDoProgresso(feitas: number, meta: number, periodo: "semana" | "mes"): string {
  return `${feitas}/${meta} ${periodo === "semana" ? "nesta semana" : "neste mês"}`;
}

/** Situação de agora de uma tarefa recorrente, para o detalhe (T2.5–T2.7). */
export function textoDaSituacao(sit: SituacaoRecorrencia, hoje: DataLocal): string {
  const quando = (d: DataLocal) => descreverPrazo(d, hoje).curto;
  switch (sit.tipo) {
    case "data_fixa":
      if (sit.atual === null) return sit.proxima ? `Começa ${quando(sit.proxima)}` : "Não tem nenhuma data";
      if (!sit.atualFeita) return `A de ${quando(sit.atual)} está por fazer`;
      return sit.proxima ? `Feita · próxima: ${quando(sit.proxima)}` : "Feita · a repetição terminou";
    case "apos_conclusao":
      return sit.ultimaVez === null || sit.proxima === null
        ? "Ainda não foi feita"
        : `Última vez: ${quando(sit.ultimaVez)} · próxima: ${quando(sit.proxima)}`;
    case "frequencia":
      return textoDoProgresso(sit.progresso.feitas, sit.progresso.meta, sit.periodo);
  }
}

/**
 * Complemento do aviso de conclusão de uma tarefa recorrente: a situação depois de gravar a
 * conclusão de `feitaEm` ("Próxima: 17 de mar", "4/5 nesta semana"). Vazio para a avulsa.
 * Calcula sobre as ocorrências de antes, mais a conclusão nova, para não esperar a releitura.
 */
export function textoDepoisDeConcluir(
  tarefa: Tarefa,
  ocorrencias: readonly Ocorrencia[],
  feitaEm: DataLocal,
  hoje: DataLocal,
): string {
  const antes = situacaoDaRecorrencia(tarefa, ocorrencias, hoje);
  if (!antes) return "";
  const quando = (d: DataLocal) => descreverPrazo(d, hoje).curto;
  if (antes.tipo === "data_fixa") {
    // Concluir a atual deixa a próxima como está. Sem atual (antes da primeira data) ou com a
    // atual já feita, a conclusão adiantou a própria `proxima`: não há o que anunciar.
    return antes.atual !== null && !antes.atualFeita && antes.proxima
      ? `Próxima: ${quando(antes.proxima)}`
      : "";
  }
  const nova: Ocorrencia = {
    id: "",
    tarefaId: tarefa.id,
    referencia: feitaEm,
    concluidaEm: 1,
    arquivadaEm: null,
    apagadoEm: null,
    nota: null,
  };
  const depois = situacaoDaRecorrencia(tarefa, [...ocorrencias, nova], hoje);
  if (depois?.tipo === "apos_conclusao" && depois.proxima) return `Próxima: ${quando(depois.proxima)}`;
  if (depois?.tipo === "frequencia") {
    return textoDoProgresso(depois.progresso.feitas, depois.progresso.meta, depois.periodo);
  }
  return "";
}

/** Rótulo do campo da nota no detalhe: diz de qual conclusão ela é. */
export function rotuloDaNota(
  tarefa: Tarefa,
  conclusao: Ocorrencia,
  ocorrencias: readonly Ocorrencia[],
  hoje: DataLocal,
): string {
  if (tarefa.concluidaEm !== null) return "Nota da conclusão";
  if (conclusao.id === ultimaConclusao(ocorrencias)?.id || !ehDataLocal(conclusao.referencia))
    return "Nota da última vez";
  return `Nota de ${descreverPrazo(conclusao.referencia, hoje).curto}`;
}
