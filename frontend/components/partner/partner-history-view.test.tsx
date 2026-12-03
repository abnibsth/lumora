import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CollaborationRequest } from "@/types/collaboration";
import type { User } from "@/types/user";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <span data-mock-image={src}>{alt}</span>
  ),
}));

import {
  buildHistoryStatusTabs,
  filterAndSortHistoryItems,
  formatDateRangeTriggerLabel,
  getHistoryCounterparty,
  PartnerHistoryView,
  PARTNERSHIP_TYPE_FILTER_OPTIONS,
} from "./partner-history-view";

const mitraUser: User = {
  id: "user-mitra-1",
  name: "Budi Santoso",
  email: "mitra@lumora.id",
  role: "mitra",
  createdAt: "2026-01-01T00:00:00Z",
  emailVerified: true,
};

const umkmUser: User = {
  id: "user-umkm-1",
  name: "Raka Pradana",
  email: "raka@arunika.id",
  role: "umkm",
  createdAt: "2026-01-01T00:00:00Z",
  emailVerified: true,
};

const sampleItems: CollaborationRequest[] = [
  {
    id: "hist-1",
    senderUserId: "user-mitra-1",
    senderName: "Budi Santoso",
    senderRole: "mitra",
    receiverUserId: "user-umkm-1",
    receiverName: "Raka Pradana",
    receiverRole: "umkm",
    businessId: "biz-1",
    businessName: "Arunika Bakery",
    businessSlug: "arunika-bakery",
    businessCategory: "F&B",
    businessLocation: "Bandung",
    partnerCompanyName: "Mitra Strategis LUMORA",
    partnerType: "Distributor",
    direction: "partner_to_umkm",
    collaborationType: "PRODUCT_DISTRIBUTION",
    collaborationTypeLabel: "Distribusi Produk",
    title: "Pengajuan Kemitraan dengan Arunika Bakery",
    message: "Diskusi distribusi produk roti.",
    proposalDetail: "Distribusi ke 15 gerai Jabodetabek.",
    status: "pending",
    expiresAt: "2027-01-01T00:00:00Z",
    createdAt: "2026-12-01T08:00:00Z",
    updatedAt: "2026-12-01T08:00:00Z",
  },
  {
    id: "hist-2",
    senderUserId: "user-mitra-1",
    senderName: "Budi Santoso",
    senderRole: "mitra",
    receiverUserId: "user-umkm-2",
    receiverName: "Sari Dewi",
    receiverRole: "umkm",
    businessId: "biz-2",
    businessName: "Kopi Ruang Senja",
    businessSlug: "kopi-ruang-senja",
    partnerCompanyName: "Mitra Strategis LUMORA",
    direction: "partner_to_umkm",
    collaborationType: "RAW_MATERIAL_SUPPLY",
    collaborationTypeLabel: "Pasokan Bahan Mentah/Baku",
    title: "Pasokan Biji Kopi Arabika",
    message: "Pasokan bulanan biji kopi.",
    proposalDetail: "",
    status: "withdrawn",
    expiresAt: "2027-01-01T00:00:00Z",
    createdAt: "2026-11-20T08:00:00Z",
    updatedAt: "2026-12-02T10:00:00Z",
  },
  {
    id: "hist-3",
    senderUserId: "user-mitra-1",
    senderName: "Budi Santoso",
    senderRole: "mitra",
    receiverUserId: "user-umkm-3",
    receiverName: "Agus Setiawan",
    receiverRole: "umkm",
    businessId: "biz-3",
    businessName: "Bengkel Sahabat",
    businessSlug: "bengkel-sahabat",
    partnerCompanyName: "Mitra Strategis LUMORA",
    direction: "partner_to_umkm",
    collaborationType: "EQUIPMENT_TOOL_SUPPLY",
    collaborationTypeLabel: "Pengadaan Alat & Kemasan Usaha",
    title: "Pengadaan Peralatan Bengkel",
    message: "Kerja sama suplai peralatan.",
    proposalDetail: "",
    status: "cancelled",
    expiresAt: "2027-01-01T00:00:00Z",
    createdAt: "2026-11-15T08:00:00Z",
    updatedAt: "2026-11-25T10:00:00Z",
  },
];

describe("PartnerHistoryView redesign", () => {
  it("renders simplified header, status tabs, compact toolbar, and removes decorative KPI cards and badges", () => {
    const html = renderToStaticMarkup(
      <PartnerHistoryView user={mitraUser} onNavigateToInbox={() => {}} />,
    );

    expect(html).toContain("Riwayat Kemitraan");
    expect(html).toContain(
      "Pantau status dan perkembangan kerja sama bisnis Anda.",
    );
    expect(html).not.toContain("Dokumentasi Kemitraan");
    expect(html).not.toContain("Total Pengajuan");

    expect(html).toContain("Semua");
    expect(html).toContain("Menunggu");
    expect(html).toContain("Disetujui");
    expect(html).toContain("Berlangsung");
    expect(html).toContain("Selesai");
    expect(html).toContain("Ditolak");
    expect(html).toContain("Dibatalkan");

    expect(html).toContain("Cari nama bisnis atau judul proposal...");
    expect(html).toContain("Semua jenis kemitraan");
    expect(html).toContain("Rentang tanggal");
  });

  it("maps actual backend history stats into underline status tabs accurately", () => {
    const tabs = buildHistoryStatusTabs({
      total: 10,
      pending: 2,
      accepted: 1,
      inProgress: 2,
      completed: 3,
      rejected: 1,
      cancelled: 1,
    });

    expect(tabs.map((t) => [t.label, t.count])).toEqual([
      ["Semua", 10],
      ["Menunggu", 2],
      ["Disetujui", 1],
      ["Berlangsung", 2],
      ["Selesai", 3],
      ["Ditolak", 1],
      ["Dibatalkan", 1],
    ]);
  });

  it("filters cancelled tab consistently with withdrawn+cancelled, filters by partnership type, and sorts accurately", () => {
    const cancelledOnly = filterAndSortHistoryItems(sampleItems, {
      statusFilter: "cancelled",
      partnershipType: "Semua",
      sort: "updated_desc",
    });
    expect(cancelledOnly.map((i) => i.id)).toEqual(["hist-2", "hist-3"]);

    const byType = filterAndSortHistoryItems(sampleItems, {
      statusFilter: "Semua",
      partnershipType: "PRODUCT_DISTRIBUTION",
      sort: "created_desc",
    });
    expect(byType.map((i) => i.id)).toEqual(["hist-1"]);

    const oldestFirst = filterAndSortHistoryItems(sampleItems, {
      statusFilter: "Semua",
      partnershipType: "Semua",
      sort: "created_asc",
    });
    expect(oldestFirst.map((i) => i.id)).toEqual([
      "hist-3",
      "hist-2",
      "hist-1",
    ]);
  });

  it("maps counterparty identity correctly for both Mitra and UMKM accounts", () => {
    const asMitra = getHistoryCounterparty(sampleItems[0], mitraUser.id);
    expect(asMitra.primaryName).toBe("Arunika Bakery");
    expect(asMitra.personName).toBe("Raka Pradana");

    const asUmkm = getHistoryCounterparty(sampleItems[0], umkmUser.id);
    expect(asUmkm.primaryName).toBe("Mitra Strategis LUMORA");
    expect(asUmkm.personName).toBe("Budi Santoso");
  });

  it("formats single date range picker trigger labels and exposes partnership type options", () => {
    expect(formatDateRangeTriggerLabel("", "")).toBe("Rentang tanggal");
    expect(
      formatDateRangeTriggerLabel("2026-12-01", "2026-12-03"),
    ).toContain("–");
    expect(PARTNERSHIP_TYPE_FILTER_OPTIONS.length).toBeGreaterThan(5);
  });
});
