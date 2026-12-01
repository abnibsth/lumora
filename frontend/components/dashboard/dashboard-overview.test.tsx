import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardOverview } from "./dashboard-overview";
import type { BusinessAnalytics } from "@/types/analytics";
import type { OwnedBusiness } from "@/types/business";

const profile: OwnedBusiness = {
  id: "1",
  slug: "kopi-bandung",
  name: "Kopi Bandung",
  category: "F&B",
  location: "Bandung",
  description: "Kopi lokal",
  story: "Dirintis bersama keluarga",
  foundedYear: 2020,
  owner: { name: "Rani", role: "Pendiri", bio: "Pemilik usaha" },
  milestones: [],
  bmc: [],
  status: "draft",
};

const secondProfile: OwnedBusiness = {
  ...profile,
  id: "2",
  slug: "roti-bogor",
  name: "Roti Bogor",
  location: "Bogor",
  logo: "https://example.com/logo.png",
  status: "published",
};

const sampleAnalytics: BusinessAnalytics = {
  businessId: "1",
  businessName: "Kopi Bandung",
  businessSlug: "kopi-bandung",
  status: "published",
  range: "30d",
  // Raw RFC3339 timestamps as returned by Go backend time.Time
  startDate: "2026-11-02T00:00:00Z",
  endDate: "2026-12-01T15:30:00Z",
  summary: {
    profileViews: 126,
    uniqueVisitors: 97,
    catalogImpressions: 405,
    bookmarksCount: 3,
    collabRequests: 0,
    contactClicks: 7,
    viewsChange: -8.7,
    visitorsChange: 0,
    impressionsChange: 12.4,
    bookmarksChange: 0,
    collabChange: 0,
    contactChange: 0,
  },
  timeSeries: [
    { date: "2026-11-02", views: 6, uniqueVisitors: 5 },
    { date: "2026-11-17", views: 8, uniqueVisitors: 6 },
    { date: "2026-12-01", views: 0, uniqueVisitors: 0 },
  ],
  funnel: [
    { stage: "Tayangan Katalog", count: 405, conversion: 100 },
    { stage: "Kunjungan Profil", count: 126, conversion: 31.1 },
    { stage: "Disimpan Mitra", count: 3, conversion: 2.4 },
    { stage: "Permintaan Kolaborasi", count: 0, conversion: 0 },
  ],
  trafficSource: [
    { source: "explore", label: "Jelajah UMKM", count: 50, percentage: 39.7 },
  ],
};

const props = {
  name: "Rani Wijaya",
  total: 0,
  savedCount: 0,
  profile: null,
  businesses: [],
  onSelect: () => {},
  onCreate: () => {},
  onEdit: () => {},
  onSaved: () => {},
  onAnalytics: () => {},
  onRetry: () => {},
  busy: false,
};

describe("workspace overview states", () => {
  it("welcomes the authenticated user and offers create only once", () => {
    const html = renderToStaticMarkup(createElement(DashboardOverview, props));
    expect(html).toContain("Rani Wijaya");
    expect(html.match(/>Buat profil<\/button>/g)).toHaveLength(1);
  });

  it("shows four real onboarding steps without invented progress for a new account", () => {
    const html = renderToStaticMarkup(createElement(DashboardOverview, props));
    expect(html).toContain("Buat profil bisnis");
    expect(html).toContain("Lengkapi informasi dan foto");
    expect(html).toContain("Tambahkan cerita usaha");
    expect(html).toContain("Publikasikan profil");
    expect(html).not.toContain('role="progressbar"');
    expect(html).not.toMatch(/\sdisabled(?:=|\s|>)/);
  });

  it("does not misrepresent a failed request as a new empty account", () => {
    const html = renderToStaticMarkup(
      createElement(DashboardOverview, { ...props, profilesError: "Koneksi gagal" }),
    );
    expect(html).toContain("Koneksi gagal");
    expect(html).toContain("Coba lagi");
    expect(html).not.toContain("Buat profil bisnis");
  });

  it("focuses on draft profile with Lanjutkan draft CTA and draft performance notice", () => {
    const html = renderToStaticMarkup(
      createElement(DashboardOverview, {
        ...props,
        total: 1,
        profile,
        businesses: [profile],
      }),
    );
    expect(html).toContain("Kopi Bandung");
    expect(html).toContain("Draft");
    expect(html).toContain("Lanjutkan draft");
    expect(html).toContain("Buat profil baru");
    expect(html).toContain("Data performa belum tersedia");
    expect(html).not.toContain("Buat profil bisnis");
  });

  it("renders four distinct performance KPIs, formatted Indonesian dates, single logo action, and linear SVG chart", () => {
    const publishedNoLogo: OwnedBusiness = { ...profile, status: "published", logo: "" };
    const html = renderToStaticMarkup(
      createElement(DashboardOverview, {
        ...props,
        total: 1,
        profile: publishedNoLogo,
        businesses: [publishedNoLogo],
        initialAnalytics: sampleAnalytics,
      }),
    );
    expect(html).toContain("Kopi Bandung");
    expect(html).toContain("Terbit");
    // Four distinct performance metrics (no duplicate completeness KPI card)
    expect(html).toContain("Tayangan Katalog");
    expect(html).toContain("Kunjungan Profil");
    expect(html).toContain("Disimpan Calon Mitra");
    expect(html).toContain("Permintaan Kolaborasi");
    expect(html).toContain("405");
    expect(html).toContain("126");
    expect(html).toContain(">0<");
    // Single logo CTA (no duplicate Tambahkan logo usaha button)
    expect(html.match(/Tambahkan logo usaha/g)).toHaveLength(1);
    // Readable Indonesian date range (no raw ISO timestamps)
    expect(html).toContain("2 November – 1 Desember 2026");
    expect(html).not.toContain("T00:00:00Z");
    expect(html).toContain("2 Nov");
    // Independent analytics cards & linear SVG path
    expect(html).toContain("Tren Kunjungan");
    expect(html).toContain("Funnel Konversi");
    expect(html).toContain("Sumber Trafik");
    expect(html).not.toMatch(/d="M [^"]* C /);
  });

  it("distinguishes missing analytics data from zero values", () => {
    const publishedWithLogo: OwnedBusiness = {
      ...profile,
      status: "published",
      logo: "https://example.com/logo.png",
    };
    const html = renderToStaticMarkup(
      createElement(DashboardOverview, {
        ...props,
        total: 1,
        profile: publishedWithLogo,
        businesses: [publishedWithLogo],
      }),
    );
    expect(html).toContain("Edit profil");
    expect(html).not.toContain("Tambahkan logo usaha");
    expect(html).toContain("Belum tersedia");
  });

  it("keeps active business switcher and secondary create action for multi-profile accounts", () => {
    const publishedNoLogo: OwnedBusiness = { ...profile, status: "published", logo: "" };
    const html = renderToStaticMarkup(
      createElement(DashboardOverview, {
        ...props,
        total: 2,
        profile: publishedNoLogo,
        businesses: [publishedNoLogo, secondProfile],
      }),
    );
    expect(html).toContain('id="overview-profile"');
    expect(html).toContain("Kopi Bandung");
    expect(html).toContain("Roti Bogor");
    expect(html).toContain("Buat profil baru");
  });
});
