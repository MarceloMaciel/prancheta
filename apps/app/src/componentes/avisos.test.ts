import { describe, expect, it, vi } from "vitest";
import { criarControleDeAvisos, type DadosAviso } from "./avisos";

function cenario(inicial = "", gravou = true) {
  let naTela: DadosAviso | undefined;
  const controle = criarControleDeAvisos((a) => {
    naTela = a;
  });
  const gravar = vi.fn(async (_texto: string) => gravou);
  const guardada: DadosAviso = { id: 2, texto: "Nota guardada" };
  const conclusao: DadosAviso = {
    id: 1,
    texto: "Concluída",
    nota: { inicial, gravar, aoGuardar: () => controle.trocar(guardada) },
  };
  const outro: DadosAviso = { id: 3, texto: "Outra coisa" };
  controle.trocar(conclusao);
  return { controle, gravar, conclusao, guardada, outro, tela: () => naTela };
}

describe("controle de avisos (T2.13)", () => {
  it("outro aviso no meio da digitação grava o rascunho e aparece", () => {
    const c = cenario();
    c.controle.rascunhar("voltar em 4 meses");
    c.controle.trocar(c.outro);
    expect(c.gravar.mock.calls).toEqual([["voltar em 4 meses"]]);
    expect(c.tela()).toBe(c.outro);
  });

  it.each([
    ["cancelado", "", null],
    ["em branco", "nota antiga", "  "],
    ["igual ao que já existia", "nota antiga", "nota antiga"],
  ])("rascunho %s não grava nada", (_nome, inicial, rascunho) => {
    const c = cenario(inicial);
    c.controle.rascunhar("algo");
    c.controle.rascunhar(rascunho);
    c.controle.trocar(c.outro);
    expect(c.gravar).not.toHaveBeenCalled();
  });

  it("guardar grava uma vez só e deixa na tela o aviso seguinte", async () => {
    const c = cenario();
    c.controle.rascunhar("ok");
    await c.controle.guardar("ok");
    expect(c.gravar).toHaveBeenCalledTimes(1);
    expect(c.tela()).toBe(c.guardada);
  });

  it("se não gravou, o aviso fica, e o rascunho ainda vale", async () => {
    const c = cenario("", false);
    c.controle.rascunhar("ok");
    await c.controle.guardar("ok");
    expect(c.tela()).toBe(c.conclusao);
    c.controle.trocar(c.outro);
    expect(c.gravar).toHaveBeenCalledTimes(2);
  });

  it("guardar que termina depois de outro aviso não toma o lugar dele", async () => {
    const c = cenario();
    c.controle.rascunhar("ok");
    const guardando = c.controle.guardar("ok");
    c.controle.trocar(c.outro);
    await guardando;
    expect(c.tela()).toBe(c.outro);
  });
});
