import { readFileSync } from "node:fs";
import path from "node:path";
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
  COLLABORATION_STATUS_FILTER_OPTIONS,
  computeSummaryFromHistoryStats,
  getCounterpartyInfo,
  PartnerRequestsView,
} from "./partner-requests-view";

const sampleUser: User = {
  id: "user-umkm-1",
  name: "Raka Pradana",
  email: "raka@arunika.id",
  role: "umkm",
  createdAt: "2026-01-01T00:00:00Z",
  emailVerified: true,
};

const sampleRequest: CollaborationRequest = {
  id: "req-1",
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
  partnerProfileId: "partner-1",
  partnerCompanyName: "Mitra Strategis LUMORA",
  partnerType: "Distributor",
  partnerLocation: "Jakarta",
  direction: "partner_to_umkm",
  collaborationType: "PRODUCT_DISTRIBUTION",
  collaborationTypeLabel: "Distribusi Produk",
  title: "Pengajuan Kemitraan dengan Arunika Bakery",
  message: "Halo, kami tertarik mendistribusikan produk roti Anda.",
  proposalDetail: "Skema distribusi untuk 15 gerai di area Jabodetabek.",
  status: "pending",
  expiresAt: "2027-01-01T00:00:00Z",
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
};

describe("global Inter Variable typography standardization", () => {
  const frontendRoot = path.resolve(__dirname, "../..");

  it("loads only Inter Variable in root layout and removes other UI font families", () => {
    const layoutSource = readFileSync(
      path.join(frontendRoot, "app/layout.tsx"),
      "utf8",
    );
    expect(layoutSource).toContain('import { Inter } from "next/font/google"');
    expect(layoutSource).toContain('weight: "variable"');
    expect(layoutSource).toContain('variable: "--font-inter"');
    expect(layoutSource).not.toMatch(/Geist/i);
    expect(layoutSource).not.toMatch(/Poppins/i);
    expect(layoutSource).not.toMatch(/Fraunces/i);
    expect(layoutSource).not.toMatch(/Plus_Jakarta_Sans/i);
  });

  it("maps sans, display, and serif tokens to Inter Variable with neutral text colors", () => {
    const cssSource = readFileSync(
      path.join(frontendRoot, "app/globals.css"),
      "utf8",
    );
    expect(cssSource).toContain(
      "--font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;",
    );
    expect(cssSource).toContain(
      "--font-display: var(--font-inter), ui-sans-serif, system-ui, sans-serif;",
    );
    expect(cssSource).toContain(
      "--font-serif: var(--font-inter), ui-sans-serif, system-ui, sans-serif;",
    );
    expect(cssSource).not.toMatch(/geist/i);
    expect(cssSource).not.toMatch(/poppins/i);
    expect(cssSource).not.toMatch(/fraunces/i);
    expect(cssSource).not.toMatch(/plus-jakarta-sans/i);
  });

  it("lists Inter Variable in website branding settings", () => {
    const settingsSource = readFileSync(
      path.join(frontendRoot, "app/admin/website-settings-view.tsx"),
      "utf8",
    );
    expect(settingsSource).toContain(">Inter Variable<");
    expect(settingsSource).not.toMatch(/Geist/i);
    expect(settingsSource).not.toMatch(/Poppins/i);
    expect(settingsSource).not.toMatch(/Fraunces/i);
  });
});

describe("PartnerRequestsView redesign", () => {
  it("renders simple header, neutral inline summary, underline tabs, and status dropdown without decorative badges", () => {
    const html = renderToStaticMarkup(
      <PartnerRequestsView user={sampleUser} onNavigateToInbox={() => {}} />,
    );

    expect(html).toContain("Permintaan Kolaborasi");
    expect(html).toContain(
      "Tinjau dan kelola pengajuan kemitraan bisnis Anda.",
    );
    expect(html).not.toContain("Manajemen Kemitraan");

    expect(html).toContain("Total Pengajuan");
    expect(html).toContain("Menunggu");
    expect(html).toContain("Diterima");
    expect(html).toContain("Ditolak / Ditarik");

    expect(html).toContain("Permintaan Masuk");
    expect(html).toContain("Permintaan Terkirim");
    expect(html).toContain("Semua status");
  });

  it("exposes all required status dropdown options", () => {
    expect(COLLABORATION_STATUS_FILTER_OPTIONS.map((o) => o.label)).toEqual([
      "Semua status",
      "Menunggu",
      "Diterima",
      "Ditolak",
      "Ditarik",
    ]);
  });

  it("aggregates collaboration history stats accurately into the 4 summary buckets", () => {
    const summary = computeSummaryFromHistoryStats({
      total: 12,
      pending: 3,
      accepted: 2,
      inProgress: 2,
      completed: 1,
      rejected: 2,
      cancelled: 2,
    });

    expect(summary).toEqual({
      total: 12,
      pending: 3,
      accepted: 5,
      declinedOrWithdrawn: 4,
    });
  });

  it("resolves counterparty metadata according to incoming vs outgoing direction", () => {
    const incomingParty = getCounterpartyInfo(sampleRequest, true);
    expect(incomingParty.primaryName).toBe("Mitra Strategis LUMORA");
    expect(incomingParty.personName).toBe("Budi Santoso");
    expect(incomingParty.role).toBe("mitra");
    expect(incomingParty.location).toBe("Jakarta");

    const outgoingParty = getCounterpartyInfo(sampleRequest, false);
    expect(outgoingParty.primaryName).toBe("Arunika Bakery");
    expect(outgoingParty.personName).toBe("Raka Pradana");
    expect(outgoingParty.role).toBe("umkm");
    expect(outgoingParty.location).toBe("Bandung");
  });
});
