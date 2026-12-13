import { describe, expect, it } from "vitest";
import { PACOTE } from "./index";

describe("@prancheta/dominio", () => {
  it("é importável e roda no Vitest", () => {
    expect(PACOTE).toBe("@prancheta/dominio");
  });
});
