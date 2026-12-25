// Tags (T2.10): etiquetas livres, várias por tarefa, que cruzam áreas (tag não é área, §3.5).
//
// A tag é gravada como a pessoa escreveu, sem o `#`. Para comparar, vale a mesma forma das áreas
// (sem acento e sem caixa): "Médico" e "medico" são a mesma tag, e a grafia já usada prevalece.

import { termoDeArea } from "./area";
import { ErroDominio } from "./erros";
import type { CamposTarefa, Tarefa } from "./tarefa";

export const TAMANHO_MAXIMO_TAG = 30;

export function mesmaTag(a: string, b: string): boolean {
  return termoDeArea(a) === termoDeArea(b);
}

/** Sem `#` na frente e com um espaço só entre as palavras; vazia ou longa demais é recusada. */
export function validarTag(texto: string): string {
  const limpa = texto
    .trim()
    .replace(/^[#\s]+/, "")
    .replace(/\s+/g, " ");
  if (limpa === "") throw new ErroDominio("A tag precisa de um nome.");
  if (limpa.length > TAMANHO_MAXIMO_TAG)
    throw new ErroDominio(`A tag pode ter até ${TAMANHO_MAXIMO_TAG} letras.`);
  return limpa;
}

function exigirNaoApagada(tarefa: Tarefa): void {
  if (tarefa.apagadoEm !== null) throw new ErroDominio("Essa tarefa foi apagada.");
}

/** Põe a tag no fim, com a grafia de `emUso` se ela já existir lá. `null` se a tarefa já a tem. */
export function inclusaoDeTag(tarefa: Tarefa, texto: string, emUso: readonly string[]): CamposTarefa | null {
  exigirNaoApagada(tarefa);
  const tag = validarTag(texto);
  if (tarefa.tags.some((t) => mesmaTag(t, tag))) return null;
  return { tags: [...tarefa.tags, emUso.find((t) => mesmaTag(t, tag)) ?? tag] };
}

/** `null` se a tarefa não tem a tag. */
export function retiradaDeTag(tarefa: Tarefa, tag: string): CamposTarefa | null {
  exigirNaoApagada(tarefa);
  const tags = tarefa.tags.filter((t) => !mesmaTag(t, tag));
  return tags.length === tarefa.tags.length ? null : { tags };
}

/** As tags das tarefas, sem repetir, em ordem alfabética. */
export function tagsEmUso(tarefas: readonly Tarefa[]): string[] {
  const porTermo = new Map<string, string>();
  for (const tag of tarefas.flatMap((t) => t.tags)) {
    const termo = termoDeArea(tag);
    if (!porTermo.has(termo)) porTermo.set(termo, tag);
  }
  return [...porTermo.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export function filtrarPorTag(tarefas: readonly Tarefa[], tag: string): Tarefa[] {
  return tarefas.filter((t) => t.tags.some((x) => mesmaTag(x, tag)));
}
