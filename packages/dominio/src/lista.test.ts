import { describe, expect, it } from "vitest";
import type { Area } from "./area";
import { AREA_PESSOAL_ID, AREA_TRABALHO_ID, ESPACO_PADRAO_ID } from "./esquema";
import {
  agruparPorQuando,
  caixaDeEntrada,
  chaveParaMover,
  filtrarPorArea,
  filtroDeTexto,
  filtroEfetivo,
  naCaixaDeEntrada,
} from "./lista";
import { chaveEntre } from "./ordem";
import type { Tarefa } from "./tarefa";

const HOJE = "2026-12-17";
const ESTUDO_ID = "0193a1b2-0000-7000-8000-0000000000e1";

const areas: Area[] = [
  {
    id: AREA_PESSOAL_ID,
    nome: "Pessoal",
    cor: "area.1",
    icone: null,
    apelidos: [],
    ordem: "a0",
    arquivadaEm: null,
  },
  {
    id: AREA_TRABALHO_ID,
    nome: "Trabalho",
    cor: "area.2",
    icone: null,
    apelidos: [],
    ordem: "a1",
    arquivadaEm: null,
  },
  { id: ESTUDO_ID, nome: "Estudo", cor: "area.3", icone: null, apelidos: [], ordem: "a2", arquivadaEm: 1 },
];

let n = 0;
function tarefa(mudar: Partial<Tarefa> = {}): Tarefa {
  n++;
  return {
    id: `0193a1b2-0000-7000-8000-${String(n).padStart(12, "0")}`,
    espacoId: ESPACO_PADRAO_ID,
    areaId: AREA_PESSOAL_ID,
    titulo: `Tarefa ${n}`,
    notas: null,
    quando: null,
    prazo: null,
    horarioAgendado: null,
    recorrencia: null,
    lembretes: [],
    tags: [],
    concluidaEm: null,
    adiamentos: 0,
    adiadaAte: null,
    ordem: "a0",
    apagadoEm: null,
    ...mudar,
  };
}

describe("Caixa de entrada", () => {
  it("é a tarefa sem quando, sem prazo e sem repetição", () => {
    expect(naCaixaDeEntrada(tarefa())).toBe(true);
    expect(naCaixaDeEntrada(tarefa({ quando: "algum_dia" }))).toBe(false);
    expect(
      naCaixaDeEntrada(tarefa({ recorrencia: { tipo: "frequencia", meta: 5, periodo: "semana" } })),
    ).toBe(false);
  });

  it("prazo sem quando já tira da Caixa (prazo é uma decisão)", () => {
    expect(naCaixaDeEntrada(tarefa({ prazo: "2026-12-20" }))).toBe(false);
  });

  it("lista só as pendentes", () => {
    const solta = tarefa();
    const lista = [solta, tarefa({ concluidaEm: 1 }), tarefa({ apagadoEm: 1 }), tarefa({ quando: "hoje" })];
    expect(caixaDeEntrada(lista)).toEqual([solta]);
  });
});

describe("agruparPorQuando", () => {
  it("separa por quando, mantém a ordem e deixa a Caixa de fora", () => {
    const h1 = tarefa({ quando: "hoje" });
    const s1 = tarefa({ quando: "semana" });
    const h2 = tarefa({ quando: "hoje" });
    const a1 = tarefa({ quando: "algum_dia" });
    const comPrazo = tarefa({ prazo: "2026-12-20" });
    const grupos = agruparPorQuando(
      [h1, s1, tarefa(), h2, a1, comPrazo, tarefa({ quando: "hoje", concluidaEm: 1 })],
      HOJE,
    );
    expect(grupos).toEqual({
      hoje: [h1, h2],
      semana: [s1],
      algum_dia: [a1],
      sem_quando: [comPrazo],
      adiadas: 0,
    });
  });

  it("tarefa de Hoje não feita continua em Hoje (o grupo não depende da data)", () => {
    expect(agruparPorQuando([tarefa({ quando: "hoje" })], HOJE).hoje).toHaveLength(1);
  });

  it("adiada some até a data e volta sozinha nela, sem marca", () => {
    const adiada = tarefa({ quando: "hoje", adiadaAte: "2026-12-18", adiamentos: 1 });
    expect(agruparPorQuando([adiada], HOJE)).toMatchObject({ hoje: [], adiadas: 1 });
    expect(agruparPorQuando([adiada], "2026-12-18")).toMatchObject({ hoje: [adiada], adiadas: 0 });
    expect(agruparPorQuando([adiada], "2026-12-25")).toMatchObject({ hoje: [adiada], adiadas: 0 });
  });
});

describe("filtro de área", () => {
  const pessoal = tarefa();
  const trabalho = tarefa({ areaId: AREA_TRABALHO_ID });
  const arquivada = tarefa({ areaId: ESTUDO_ID });
  const desconhecida = tarefa({ areaId: "0193a1b2-0000-7000-8000-0000000000ff" });
  const todas = [pessoal, trabalho, arquivada, desconhecida];

  it("Tudo mostra tudo, menos área arquivada", () => {
    expect(filtrarPorArea(todas, { tipo: "tudo" }, areas, AREA_PESSOAL_ID)).toEqual({
      visiveis: [pessoal, trabalho, desconhecida],
      escondidas: 0,
    });
  });

  it("uma área: conta as escondidas de áreas ativas", () => {
    const filtro = { tipo: "area", areaId: AREA_TRABALHO_ID } as const;
    expect(filtrarPorArea(todas, filtro, areas, AREA_PESSOAL_ID)).toEqual({
      visiveis: [trabalho],
      escondidas: 2,
    });
  });

  it("área desconhecida aparece na área padrão", () => {
    const filtro = { tipo: "area", areaId: AREA_PESSOAL_ID } as const;
    expect(filtrarPorArea(todas, filtro, areas, AREA_PESSOAL_ID).visiveis).toEqual([pessoal, desconhecida]);
  });

  it("filtro numa área arquivada ou que não existe vale Tudo", () => {
    expect(filtroEfetivo({ tipo: "area", areaId: ESTUDO_ID }, areas)).toEqual({ tipo: "tudo" });
    expect(filtroEfetivo({ tipo: "area", areaId: "x" }, areas)).toEqual({ tipo: "tudo" });
    const trabalhoFiltro = { tipo: "area", areaId: AREA_TRABALHO_ID } as const;
    expect(filtroEfetivo(trabalhoFiltro, areas)).toBe(trabalhoFiltro);
  });

  it("lê o filtro guardado; texto estranho vira Tudo", () => {
    expect(filtroDeTexto(JSON.stringify({ tipo: "area", areaId: AREA_TRABALHO_ID }))).toEqual({
      tipo: "area",
      areaId: AREA_TRABALHO_ID,
    });
    for (const texto of [undefined, "", "{", '{"tipo":"area"}', "null", '"tudo"']) {
      expect(filtroDeTexto(texto)).toEqual({ tipo: "tudo" });
    }
  });
});

describe("chaveParaMover", () => {
  const lista = ["a0", "a1", "a2", "a3"].map((ordem) => ({ ordem }));
  const ordenar = (mover: number, para: number) => {
    const chave = chaveParaMover(lista, mover, para);
    return [...lista.filter((_, i) => i !== mover).map((t) => t.ordem), chave].sort();
  };

  it("sobe, desce, vai para o topo e para o fim", () => {
    const posicao = (mover: number, para: number) =>
      ordenar(mover, para).indexOf(chaveParaMover(lista, mover, para));
    expect(posicao(2, 1)).toBe(1);
    expect(posicao(1, 2)).toBe(2);
    expect(posicao(3, 0)).toBe(0);
    expect(posicao(0, 3)).toBe(3);
  });

  it("vizinhos com a mesma chave: vai logo depois dos iguais, sem pular os próximos", () => {
    const iguais = [{ ordem: "a0" }, { ordem: "a1" }, { ordem: "a1" }, { ordem: "a2" }];
    const chave = chaveParaMover(iguais, 0, 1);
    expect(chave > "a1" && chave < "a2").toBe(true);
  });

  it("recusa posição fora da lista", () => {
    expect(() => chaveParaMover(lista, 0, 4)).toThrow(RangeError);
    expect(chaveParaMover([{ ordem: chaveEntre(null, null) }], 0, 0)).toBeTypeOf("string");
  });
});
