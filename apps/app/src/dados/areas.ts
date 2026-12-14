// Operações de área (T2.12): leem as áreas e a área padrão, aplicam a regra do domínio e gravam
// pela camada de operações (`escrita.ts`). Área nunca é apagada, só arquivada (§3.5).

import {
  type Area,
  arquivamento,
  type CamposArea,
  CONFIGURACAO_ID,
  chaveEntre,
  desarquivamento,
  type EdicaoArea,
  ErroDominio,
  edicaoDeArea,
  novaArea,
  trocaDeAreaPadrao,
} from "@prancheta/dominio";
import { criar, escrever } from "./escrita";
import { lerAreaPadrao, listarAreas } from "./leitura";

/** Cria a área no fim da lista. Devolve o ID. */
export async function criarArea(
  nome: string,
  cor: string,
  apelidos: readonly string[] = [],
): Promise<string> {
  const areas = await listarAreas();
  const ultima = areas.reduce<string | null>(
    (maior, a) => (maior === null || a.ordem > maior ? a.ordem : maior),
    null,
  );
  return criar("area", novaArea({ nome, cor, apelidos, ordem: chaveEntre(ultima, null) }, areas));
}

async function aplicar(
  id: string,
  regra: (area: Area, areas: Area[], areaPadraoId: string) => CamposArea | null,
): Promise<void> {
  const [areas, areaPadraoId] = await Promise.all([listarAreas(), lerAreaPadrao()]);
  const area = areas.find((a) => a.id === id);
  if (!area) throw new ErroDominio("Essa área não existe.");
  const campos = regra(area, areas, areaPadraoId);
  if (campos) await escrever("area", id, campos);
}

/** Renomear, trocar a cor ou os apelidos. */
export function editarArea(id: string, mudancas: EdicaoArea): Promise<void> {
  return aplicar(id, (area, areas) => edicaoDeArea(area, mudancas, areas));
}

export function arquivarArea(id: string): Promise<void> {
  return aplicar(id, (area, areas, padrao) => arquivamento(area, padrao, areas, Date.now()));
}

export function desarquivarArea(id: string): Promise<void> {
  return aplicar(id, (area, areas) => desarquivamento(area, areas));
}

/** Troca a área padrão para itens novos (linha `configuracao`, sincronizada). */
export async function trocarAreaPadrao(novaId: string): Promise<void> {
  const [areas, atual] = await Promise.all([listarAreas(), lerAreaPadrao()]);
  const campos = trocaDeAreaPadrao(atual, novaId, areas);
  if (campos) await escrever("configuracao", CONFIGURACAO_ID, campos);
}
