const MONTHS_SHORT_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const MONTHS_FULL_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

function extractDateParts(value?: string | null): { year: number; month: number; day: number } | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return {
    year: parsed.getUTCFullYear(),
    month: parsed.getUTCMonth(),
    day: parsed.getUTCDate(),
  };
}

/** e.g. "2 Nov" */
export function formatAxisDateID(value?: string | null): string {
  const parts = extractDateParts(value);
  if (!parts) return value ?? "";
  return `${parts.day} ${MONTHS_SHORT_ID[parts.month]}`;
}

/** e.g. "17 November 2026" */
export function formatFullDateID(value?: string | null): string {
  const parts = extractDateParts(value);
  if (!parts) return value ?? "";
  return `${parts.day} ${MONTHS_FULL_ID[parts.month]} ${parts.year}`;
}

/** e.g. "2 November – 1 Desember 2026" or "20 Desember 2025 – 19 Januari 2026" */
export function formatDateRangeID(start?: string | null, end?: string | null): string | null {
  const s = extractDateParts(start);
  const e = extractDateParts(end);
  if (!s || !e) return null;
  if (s.year === e.year) {
    return `${s.day} ${MONTHS_FULL_ID[s.month]} – ${e.day} ${MONTHS_FULL_ID[e.month]} ${e.year}`;
  }
  return `${s.day} ${MONTHS_FULL_ID[s.month]} ${s.year} – ${e.day} ${MONTHS_FULL_ID[e.month]} ${e.year}`;
}

export function buildLinearPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  return pts
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");
}
