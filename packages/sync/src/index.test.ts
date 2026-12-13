import { describe, expect, it } from "vitest";
import { PACOTE } from "./index";

describe("@prancheta/sync", () => {
  it("é importável e roda no Vitest", () => {
    expect(PACOTE).toBe("@prancheta/sync");
  });
});
