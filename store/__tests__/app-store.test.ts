import { resolveLanguage } from "../app-store";

describe("resolveLanguage", () => {
  it("maps a Vietnamese device to vi", () => {
    expect(resolveLanguage("vi")).toBe("vi");
  });

  it("maps any other language to en", () => {
    expect(resolveLanguage("en")).toBe("en");
    expect(resolveLanguage("fi")).toBe("en");
  });

  it("falls back to en when the device reports no language", () => {
    expect(resolveLanguage(null)).toBe("en");
    expect(resolveLanguage(undefined)).toBe("en");
  });
});
