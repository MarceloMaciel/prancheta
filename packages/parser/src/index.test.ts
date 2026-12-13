import { describe, expect, it } from "vitest";
import { PACOTE } from "./index";

describe("@prancheta/parser", () => {
  it("é importável e roda no Vitest", () => {
    expect(PACOTE).toBe("@prancheta/parser");
  });
});
