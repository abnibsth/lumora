import { describe, expect, it } from "vitest";
import { getRedirectTarget } from "./redirect";
import { ROUTES } from "./constants";

describe("getRedirectTarget", () => {
  it("preserves safe internal paths with query parameters", () => {
    expect(getRedirectTarget("/business/arunika-bakery?action=message")).toBe(
      "/business/arunika-bakery?action=message",
    );
    expect(getRedirectTarget("/dashboard?view=inbox&conversation=abc")).toBe(
      "/dashboard?view=inbox&conversation=abc",
    );
  });

  it("blocks external, protocol-relative, and malformed redirects", () => {
    expect(getRedirectTarget("https://evil.example/phish")).toBe(ROUTES.dashboard);
    expect(getRedirectTarget("//evil.example/phish")).toBe(ROUTES.dashboard);
    expect(getRedirectTarget("/\\evil.example")).toBe(ROUTES.dashboard);
    expect(getRedirectTarget("javascript:alert(1)")).toBe(ROUTES.dashboard);
    expect(getRedirectTarget("")).toBe(ROUTES.dashboard);
    expect(getRedirectTarget(undefined)).toBe(ROUTES.dashboard);
  });
});
