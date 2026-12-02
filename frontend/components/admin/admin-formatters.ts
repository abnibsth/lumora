import {
  MASTER_TAXONOMY_LIST,
  MASTER_TAXONOMY_REGISTRY,
  type MasterTaxonomyID,
} from "@/types/partner";

const ID_MONTHS_SHORT = [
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

export function formatAdminCount(value: number): string {
  return new Intl.NumberFormat("id-ID").format(value);
}

export function formatAdminShortDate(iso?: string | null): string {
  if (!iso) return "-";
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = Number(match[1]);
    const monthIdx = Number(match[2]) - 1;
    const day = Number(match[3]);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      return `${day} ${ID_MONTHS_SHORT[monthIdx]} ${year}`;
    }
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return `${date.getUTCDate()} ${ID_MONTHS_SHORT[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function formatBusinessPublication(status: string): {
  label: string;
  tone: "success" | "neutral";
} {
  switch (status) {
    case "published":
      return { label: "Terbit", tone: "success" };
    case "draft":
      return { label: "Draft", tone: "neutral" };
    case "archived":
      return { label: "Diarsipkan", tone: "neutral" };
    default:
      return { label: status, tone: "neutral" };
  }
}

export function formatUserRoleLabel(role: string): string {
  switch (role) {
    case "admin":
      return "Administrator";
    case "umkm":
      return "Pelaku UMKM";
    case "mitra":
      return "Mitra";
    default:
      return role;
  }
}

/**
 * Converts a stored partnership taxonomy identifier (e.g. PRODUCT_DISTRIBUTION)
 * or legacy Indonesian label into a clean, readable Indonesian label.
 */
export function formatPartnershipLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const upper = trimmed.toUpperCase() as MasterTaxonomyID;
  const meta = MASTER_TAXONOMY_REGISTRY[upper];
  if (meta) {
    return meta.umkmSeekLabel;
  }

  // Fallback for unexpected UPPER_SNAKE values without leaking raw enum tokens
  if (/^[A-Z0-9_]+$/.test(trimmed)) {
    return trimmed
      .toLowerCase()
      .split("_")
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
      .join(" ");
  }

  return trimmed;
}

export const PARTNERSHIP_FILTER_OPTIONS = [
  { value: "all", label: "Semua kebutuhan kemitraan" },
  ...MASTER_TAXONOMY_LIST.map((id) => ({
    value: id,
    label: MASTER_TAXONOMY_REGISTRY[id].umkmSeekLabel,
  })),
];
