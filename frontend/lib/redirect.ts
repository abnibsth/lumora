import { ROUTES } from "@/lib/constants";

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Validates an internal redirect target to prevent open-redirect vulnerabilities.
 * Only allows same-origin relative paths starting with a single "/".
 */
export function getRedirectTarget(next: string | string[] | undefined): string {
  const raw = Array.isArray(next) ? next[0] : next;
  if (typeof raw !== "string") return ROUTES.dashboard;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    hasControlChar(trimmed)
  ) {
    return ROUTES.dashboard;
  }
  try {
    const parsed = new URL(trimmed, "https://lumora.local");
    if (parsed.origin !== "https://lumora.local") {
      return ROUTES.dashboard;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return ROUTES.dashboard;
  }
}
