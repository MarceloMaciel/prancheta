import { describe, expect, it } from "vitest";
import { PACOTE } from "./index";

describe("@prancheta/cripto", () => {
  it("é importável e roda no Vitest", () => {
    expect(PACOTE).toBe("@prancheta/cripto");
  });
});
