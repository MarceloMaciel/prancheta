import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { resumoDaTag } from "../telas/textos";
import { FiltroTag } from "./FiltroTag";

const desenhar = (tags: string[], ativa: string | null) =>
  renderToStaticMarkup(<FiltroTag tags={tags} ativa={ativa} aoTrocar={() => undefined} />);

describe("filtro por tag (T2.10)", () => {
  it("some quando nenhuma tarefa tem tag", () => {
    expect(desenhar([], null)).toBe("");
  });

  it("marca só a tag ativa", () => {
    const html = desenhar(["casa", "Médico"], "Médico");
    expect(html).toContain('aria-pressed="false">#casa');
    expect(html).toContain('aria-pressed="true">#Médico');
  });

  it("o resumo diz quantas o filtro esconde", () => {
    expect(resumoDaTag("casa", 4)).toBe("Só com #casa; mais 4 sem essa tag.");
    expect(resumoDaTag("casa", 0)).toBe("Só com #casa.");
  });
});
