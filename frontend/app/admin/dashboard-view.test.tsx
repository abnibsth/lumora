import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AdminOverview } from "@/lib/api";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children?: ReactNode;
    [key: string]: unknown;
  }) => createElement("a", { href, ...rest }, children),
}));

vi.mock("./admin-shell", () => ({
  useAdminNav: () => ({
    activeTab: 0,
    activeView: "dashboard",
    overview: undefined,
    refreshOverview: vi.fn(),
    setActiveTab: vi.fn(),
    tabFilter: null,
    setTabFilter: vi.fn(),
    tabSearch: null,
    setTabSearch: vi.fn(),
    navigateToTab: vi.fn(),
    navigateToView: vi.fn(),
  }),
}));

import DashboardView from "./dashboard-view";
import {
  AdminRecentBusinessesTable,
  AdminRegistrationChart,
  buildSixMonthWindow,
  formatPublicationStatus,
} from "./dashboard-sections";

function createSampleOverview(
  overrides: Partial<AdminOverview> = {},
): AdminOverview {
  return {
    metrics: {
      totalUsers: 18,
      totalUmkmUsers: 14,
      totalMitraUsers: 4,
      totalBusinesses: 11,
      publishedBusinesses: 11,
      unverifiedPublishedBusinesses: 5,
    },
    registrationGrowth: [
      { month: "2026-07-01T00:00:00Z", count: 1 },
      { month: "2026-08-01T00:00:00Z", count: 2 },
      { month: "2026-09-01T00:00:00Z", count: 2 },
      { month: "2026-10-01T00:00:00Z", count: 5 },
    ],
    recentBusinesses: [
      {
        id: "b-1",
        name: "Arunika Bakery",
        category: "F&B",
        location: "Bogor",
        createdAt: "2026-10-25T10:00:00Z",
        status: "published",
        verified: true,
      },
      {
        id: "b-2",
        name: "Kopi Ruang Senja",
        category: "F&B",
        location: "Bandung",
        createdAt: "2026-10-14T10:00:00Z",
        status: "published",
        verified: false,
      },
      {
        id: "b-3",
        name: "Nara Studio",
        category: "Fashion",
        location: "Jakarta",
        createdAt: "2026-10-08T10:00:00Z",
        status: "draft",
        verified: false,
      },
      {
        id: "b-4",
        name: "Nara Studio Kriya",
        category: "Fashion",
        location: "Bandung",
        createdAt: "2026-10-07T10:00:00Z",
        status: "published",
        verified: true,
      },
      {
        id: "b-5",
        name: "Sari Rempah Nusantara",
        category: "Agribisnis",
        location: "Malang",
        createdAt: "2026-10-02T10:00:00Z",
        status: "archived",
        verified: false,
      },
      {
        id: "b-6",
        name: "Tenun Pesisir",
        category: "Kriya",
        location: "Lombok",
        createdAt: "2026-09-29T10:00:00Z",
        status: "published",
        verified: false,
      },
    ],
    ...overrides,
  };
}

describe("Admin DashboardView", () => {
  const fixedDate = new Date(2026, 11, 2); // 2 Des 2026

  it("renders compact header, four KPI cards, and operational queue without legacy clutter", () => {
    const html = renderToStaticMarkup(
      createElement(DashboardView, {
        overview: createSampleOverview(),
        referenceDate: fixedDate,
      }),
    );

    // Compact header
    expect(html).toContain(">Dashboard<");
    expect(html).toContain("Ringkasan aktivitas dan pengelolaan platform LUMORA.");

    // Four compact KPI cards
    expect(html).toContain("Pengguna UMKM");
    expect(html).toContain("Pengguna Mitra");
    expect(html).toContain("Profil Bisnis");
    expect(html).toContain("Menunggu Verifikasi");
    expect(html).toContain("11 terbit di katalog");

    // Operational review queue
    expect(html).toContain("5 profil bisnis menunggu verifikasi");
    expect(html).toContain("Tinjau Verifikasi");

    // Removed anti-patterns / technical jargon / placeholder cards
    expect(html).not.toContain("Dashboard Administrator");
    expect(html).not.toContain("berbasis data produksi");
    expect(html).not.toContain("Belum Diintegrasikan");
    expect(html).not.toContain("PostgreSQL");
  });

  it("shows published and draft breakdown when draft profiles exist", () => {
    const html = renderToStaticMarkup(
      createElement(DashboardView, {
        overview: createSampleOverview({
          metrics: {
            totalUsers: 18,
            totalUmkmUsers: 14,
            totalMitraUsers: 4,
            totalBusinesses: 12,
            publishedBusinesses: 9,
            unverifiedPublishedBusinesses: 0,
          },
        }),
        referenceDate: fixedDate,
      }),
    );

    expect(html).toContain("9 terbit · 3 draft");
    expect(html).toContain("Tidak ada antrean verifikasi saat ini");
    expect(html).toContain("Buka Manajemen UMKM");
  });
});

describe("AdminRegistrationChart", () => {
  const fixedDate = new Date(2026, 11, 2); // 2 Des 2026

  it("builds a 6-month rolling window marking the current month as incomplete", () => {
    const points = buildSixMonthWindow(
      [
        { month: "2026-07-01T00:00:00Z", count: 1 },
        { month: "2026-10-01T00:00:00Z", count: 5 },
      ],
      fixedDate,
    );

    expect(points).toHaveLength(6);
    expect(points[0]).toMatchObject({
      key: "2026-07",
      shortLabel: "Jul 26",
      count: 1,
      isCurrentMonth: false,
    });
    expect(points[3]).toMatchObject({
      key: "2026-10",
      shortLabel: "Okt 26",
      count: 5,
      isCurrentMonth: false,
    });
    expect(points[5]).toMatchObject({
      key: "2026-12",
      shortLabel: "Des 26",
      count: 0,
      isCurrentMonth: true,
    });
  });

  it("distinguishes zero activity from missing data", () => {
    const zeroHtml = renderToStaticMarkup(
      createElement(AdminRegistrationChart, {
        registrationGrowth: [],
        referenceDate: fixedDate,
      }),
    );
    expect(zeroHtml).toContain("0 pendaftaran dalam 6 bulan terakhir");

    const missingHtml = renderToStaticMarkup(
      createElement(AdminRegistrationChart, {
        registrationGrowth: undefined,
        referenceDate: fixedDate,
      }),
    );
    expect(missingHtml).toContain("Data grafik belum tersedia");
  });

  it("renders chart with current-month indicator and without DB footnotes", () => {
    const html = renderToStaticMarkup(
      createElement(AdminRegistrationChart, {
        registrationGrowth: createSampleOverview().registrationGrowth,
        referenceDate: fixedDate,
      }),
    );

    expect(html).toContain("Pendaftaran Profil Bulanan");
    expect(html).toContain("Jul 26 – Des 26");
    expect(html).toContain("Bulan berjalan (periode belum selesai)");
    expect(html).not.toContain("PostgreSQL");
  });
});

describe("AdminRecentBusinessesTable", () => {
  it("maps publication statuses to clean Indonesian labels", () => {
    expect(formatPublicationStatus("published").label).toBe("Terbit");
    expect(formatPublicationStatus("draft").label).toBe("Draft");
    expect(formatPublicationStatus("archived").label).toBe("Diarsipkan");
  });

  it("renders Indonesian statuses, row actions, and honest count disclosure", () => {
    const sample = createSampleOverview();
    const html = renderToStaticMarkup(
      createElement(AdminRecentBusinessesTable, {
        recentBusinesses: sample.recentBusinesses,
        totalBusinesses: sample.metrics.totalBusinesses,
        onManageAll: vi.fn(),
        onInspectBusiness: vi.fn(),
      }),
    );

    expect(html).toContain("Terbit");
    expect(html).toContain("Draft");
    expect(html).toContain("Diarsipkan");
    expect(html).toContain("Terverifikasi");
    expect(html).toContain("Belum diverifikasi");
    expect(html).toContain(">Tinjau<");
    expect(html).toContain(">Detail<");
    expect(html).toContain("Kelola Semua");
    expect(html).toContain("Tampilkan 6 terbaru");
    expect(html).toContain("profil terbaru dari");
    expect(html).toContain("profil aktif");
    expect(html).not.toContain(">published<");
    expect(html).not.toContain("Lihat Semua (10)");
  });

  it("renders clean empty state when no businesses exist", () => {
    const html = renderToStaticMarkup(
      createElement(AdminRecentBusinessesTable, {
        recentBusinesses: [],
        totalBusinesses: 0,
        onManageAll: vi.fn(),
        onInspectBusiness: vi.fn(),
      }),
    );

    expect(html).toContain("Belum ada profil bisnis");
  });
});
