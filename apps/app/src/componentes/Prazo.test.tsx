// T2.4: prazo vencido usa `cor.atraso-suave`, nunca vermelho (invariante 6).

import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Prazo } from "./Prazo";

const css = readFileSync(new URL("../estilo.css", import.meta.url), "utf8");

/** Declarações da regra CSS de um seletor exato (`.prazo-atraso { … }`). */
function regra(seletor: string): string {
  const m = new RegExp(`(?:^|\\n)${seletor.replace(".", "\\.")}\\s*\\{([^}]*)\\}`).exec(css);
  if (!m?.[1]) throw new Error(`regra ${seletor} não encontrada em estilo.css`);
  return m[1];
}

describe("Prazo", () => {
  it("vencido ganha a classe de atraso suave", () => {
    const html = renderToStaticMarkup(<Prazo prazo="2026-12-16" hoje="2026-12-17" />);
    expect(html).toContain('class="prazo prazo-atraso"');
    expect(html).toContain("prazo ontem");
  });

  it("hoje e futuro não são atraso", () => {
    for (const prazo of ["2026-12-17", "2026-12-18"]) {
      expect(renderToStaticMarkup(<Prazo prazo={prazo} hoje="2026-12-17" />)).toContain('class="prazo"');
    }
  });

  it("a classe de atraso usa só os tokens de atraso suave, nunca perigo ou cor crua", () => {
    const declaracoes = regra(".prazo-atraso");
    expect(declaracoes).toContain("var(--cor-atraso-suave-fundo)");
    expect(declaracoes).toContain("var(--cor-atraso-suave-texto)");
    expect(declaracoes).not.toMatch(/perigo|#[0-9a-f]{3,8}|rgb|hsl|\bred\b/i);
  });
});
