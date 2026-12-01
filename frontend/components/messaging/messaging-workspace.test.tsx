import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CollaborationEventCard } from "./messaging-helpers";
import { MessagingWorkspace } from "./messaging-workspace";
import type { CollaborationCard } from "@/types/collaboration";
import type { User } from "@/types/user";

const mitraUser: User = {
  id: "u-mitra-1",
  name: "Budi Santoso",
  email: "mitra@lumora.id",
  role: "mitra",
  emailVerified: true,
  createdAt: "2026-01-01T00:00:00Z",
};

const umkmUser: User = {
  id: "u-umkm-1",
  name: "Raka Pradana",
  email: "umkm@lumora.id",
  role: "umkm",
  emailVerified: true,
  createdAt: "2026-01-01T00:00:00Z",
};

const sampleCard: CollaborationCard = {
  id: "req-1",
  title: "Distribusi Produk Jawa Barat",
  collaborationType: "PRODUCT_DISTRIBUTION",
  collaborationTypeLabel: "Distribusi Produk",
  status: "pending",
  direction: "partner_to_umkm",
  senderUserId: "u-mitra-1",
  receiverUserId: "u-umkm-1",
  createdAt: "2026-11-25T10:00:00Z",
  updatedAt: "2026-11-25T10:00:00Z",
};

describe("CollaborationEventCard", () => {
  it("renders proposal metadata and reflects live database statuses", () => {
    const pendingHtml = renderToStaticMarkup(
      createElement(CollaborationEventCard, {
        card: sampleCard,
        onViewDetail: () => {},
      }),
    );
    expect(pendingHtml).toContain("Distribusi Produk Jawa Barat");
    expect(pendingHtml).toContain("Distribusi Produk");
    expect(pendingHtml).toContain("Menunggu Respons");
    expect(pendingHtml).toContain("Lihat Detail");

    const acceptedHtml = renderToStaticMarkup(
      createElement(CollaborationEventCard, {
        card: { ...sampleCard, status: "accepted" },
        onViewDetail: () => {},
      }),
    );
    expect(acceptedHtml).toContain("Disetujui");

    const rejectedHtml = renderToStaticMarkup(
      createElement(CollaborationEventCard, {
        card: { ...sampleCard, status: "rejected" },
        onViewDetail: () => {},
      }),
    );
    expect(rejectedHtml).toContain("Ditolak");
  });
});

describe("MessagingWorkspace", () => {
  it("uses clean Pesan header without legacy approval-gated copy for Mitra", () => {
    const html = renderToStaticMarkup(
      createElement(MessagingWorkspace, {
        user: mitraUser,
      }),
    );
    expect(html).toContain("Pesan");
    expect(html).not.toContain("Komunikasi Terbuka");
    expect(html).not.toContain("otomatis terbuka begitu pengajuan kolaborasi disetujui");
  });

  it("renders cleanly for UMKM accounts", () => {
    const html = renderToStaticMarkup(
      createElement(MessagingWorkspace, {
        user: umkmUser,
      }),
    );
    expect(html).toContain("Pesan");
    expect(html).not.toContain("Komunikasi Terbuka");
  });
});
