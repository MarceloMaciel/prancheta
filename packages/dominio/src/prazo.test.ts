import { describe, expect, it } from "vitest";
import { descreverPrazo } from "./prazo";

// 2026-12-17 é uma quinta-feira.
const HOJE = "2026-12-17";

describe("descreverPrazo", () => {
  it("hoje, amanhã e ontem", () => {
    expect(descreverPrazo(HOJE, HOJE)).toMatchObject({ curto: "hoje", vencido: false });
    expect(descreverPrazo("2026-12-18", HOJE)).toMatchObject({ curto: "amanhã", vencido: false });
    expect(descreverPrazo("2026-12-16", HOJE)).toMatchObject({ curto: "ontem", vencido: true });
  });

  it("dia da semana até 6 dias à frente", () => {
    expect(descreverPrazo("2026-12-19", HOJE).curto).toBe("sábado");
    expect(descreverPrazo("2026-12-23", HOJE).curto).toBe("quarta");
    expect(descreverPrazo("2026-12-24", HOJE).curto).toBe("24 de dez");
  });

  it("data com o ano quando não é deste ano", () => {
    expect(descreverPrazo("2027-01-10", HOJE)).toEqual({
      curto: "10 de jan de 2027",
      longo: "dom, 10 de janeiro de 2027",
      vencido: false,
    });
    expect(descreverPrazo("2026-12-01", HOJE)).toEqual({
      curto: "1 de dez",
      longo: "ter, 1 de dezembro",
      vencido: true,
    });
  });

  it("não depende do horário de verão", () => {
    // Virada do horário de verão de Nova York (TZ dos testes) em 2026-03-08.
    expect(descreverPrazo("2026-03-09", "2026-03-08").curto).toBe("amanhã");
  });
});
