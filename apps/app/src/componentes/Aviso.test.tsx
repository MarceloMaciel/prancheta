import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Aviso, CampoNota } from "./Aviso";
import type { DadosAviso } from "./avisos";

const nada = () => undefined;

function botoes(aviso: DadosAviso): string[] {
  const html = renderToStaticMarkup(
    <Aviso aviso={aviso} aoFechar={nada} aoRascunhar={nada} aoGuardar={nada} />,
  );
  return [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1] as string);
}

describe("Aviso", () => {
  it("mostra todas as ações, na ordem: a nota guardada mantém o Desfazer (T2.13)", () => {
    const acoes = [
      { rotulo: "Ver", fazer: nada },
      { rotulo: "Desfazer", fazer: nada },
    ];
    expect(botoes({ id: 1, texto: "Nota guardada", acoes })).toEqual(["Ver", "Desfazer"]);
  });

  it("a conclusão oferece a nota junto do Desfazer", () => {
    const acoes = [{ rotulo: "Desfazer", fazer: nada }];
    const nota = (inicial: string) => ({ inicial, gravar: async () => true, aoGuardar: nada });
    expect(botoes({ id: 1, texto: "Concluída", acoes, nota: nota("") })).toEqual(["+ nota", "Desfazer"]);
    expect(botoes({ id: 1, texto: "Concluída", acoes, nota: nota("ok") })).toEqual(["Ver nota", "Desfazer"]);
  });

  it("o campo da nota mantém as quebras de linha", () => {
    const html = renderToStaticMarkup(
      <CampoNota
        valor={"voltar em 4 meses\nlevar exame"}
        aoMudar={nada}
        aoCancelar={nada}
        aoGuardar={nada}
      />,
    );
    expect(html).toMatch(/<textarea[^>]*>voltar em 4 meses\nlevar exame<\/textarea>/);
  });

  it("sem ação, só o texto", () => {
    expect(botoes({ id: 1, texto: "Movida para Hoje" })).toEqual([]);
  });
});
