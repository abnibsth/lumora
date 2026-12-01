import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PartnerOverview } from "./partner-overview";
import {
  PartnerCollaborationOverview,
  PartnerMatchingSection,
  PartnerSavedListSection,
} from "./partner-overview-sections";
import type { Business } from "@/types/business";
import type { CollaborationRequest } from "@/types/collaboration";
import type {
  BusinessMatchList,
  PartnerPreferences,
  PartnerProfile,
} from "@/types/partner";
import type { User } from "@/types/user";

const sampleUser: User = {
  id: "u-partner-1",
  name: "Mitra Strategis LUMORA",
  email: "mitra@lumora.id",
  role: "mitra",
  emailVerified: true,
  createdAt: "2026-01-01T00:00:00Z",
};

const completeProfile: PartnerProfile = {
  id: "p-1",
  userId: "u-partner-1",
  companyName: "PT Nusantara Distribusi Pangan",
  partnerType: "Distributor",
  logo: "",
  location: "Bandung",
  operationalCoverage: "Jawa Barat",
  description: "Distributor F&B regional",
  offeredCollaborations: ["PRODUCT_DISTRIBUTION"],
  contactEmail: "halo@nusantara.co.id",
  contactPhone: "+628123456789",
  contactSocial: "",
  shareContact: true,
  completeness: 100,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const unconfiguredPrefs: PartnerPreferences = {
  id: "",
  userId: "u-partner-1",
  partnerProfileId: "p-1",
  targetCategories: [],
  searchRegion: "",
  strictRegionMatch: false,
  seekingCollaborations: [],
  specificNeeds: "",
  qualificationCriteria: "",
  hasPreferences: false,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const configuredPrefs: PartnerPreferences = {
  ...unconfiguredPrefs,
  id: "pref-1",
  targetCategories: ["F&B", "Retail"],
  searchRegion: "Bandung",
  seekingCollaborations: ["PRODUCT_DISTRIBUTION"],
  hasPreferences: true,
};

const savedBusinessNoImage: Business = {
  id: "b-1",
  slug: "warung-kopi-lokal",
  name: "Warung Kopi Lokal",
  category: "F&B",
  location: "Bandung",
  description: "Kedai kopi lokal dengan biji kopi pilihan Jawa Barat.",
  story: "Dirintis sejak 2021.",
  foundedYear: 2021,
  owner: { name: "Raka", role: "Pendiri", bio: "Pelaku UMKM" },
  milestones: [],
  bmc: [],
  verified: true,
};

const sampleMatches: BusinessMatchList = {
  items: [
    {
      business: savedBusinessNoImage,
      matchScore: 88,
      reasons: [
        {
          type: "SECTOR",
          label: "Sektor Target Sesuai",
          detail: "Kategori F&B masuk dalam fokus sektor yang Anda cari.",
        },
      ],
    },
  ],
  total: 1,
  page: 1,
  limit: 6,
  hasPreferences: true,
};

const sampleCollaborations: CollaborationRequest[] = [
  {
    id: "req-1",
    senderUserId: "u-partner-1",
    senderName: "Mitra Strategis LUMORA",
    senderRole: "mitra",
    receiverUserId: "u-umkm-1",
    receiverName: "Raka Pradana",
    receiverRole: "umkm",
    businessId: "b-1",
    businessName: "Warung Kopi Lokal",
    businessSlug: "warung-kopi-lokal",
    direction: "partner_to_umkm",
    collaborationType: "PRODUCT_DISTRIBUTION",
    collaborationTypeLabel: "Distribusi Produk",
    title: "Distribusi Kopi Kemasan Jawa Barat",
    message: "Kami tertarik mendistribusikan produk kopi kemasan Anda.",
    proposalDetail: "",
    status: "pending",
    expiresAt: "2027-01-01T00:00:00Z",
    createdAt: "2026-11-20T00:00:00Z",
    updatedAt: "2026-11-25T00:00:00Z",
  },
  {
    id: "req-2",
    senderUserId: "u-umkm-2",
    senderName: "Nara",
    senderRole: "umkm",
    receiverUserId: "u-partner-1",
    receiverName: "Mitra Strategis LUMORA",
    receiverRole: "mitra",
    businessId: "b-2",
    businessName: "Nara Studio",
    businessSlug: "nara-studio",
    direction: "umkm_to_partner",
    collaborationType: "RETAIL_CONSIGNMENT",
    collaborationTypeLabel: "Konsinyasi / Titip Jual",
    title: "Titip Jual Produk Gerai Bandung",
    message: "Pengajuan konsinyasi untuk 3 gerai.",
    proposalDetail: "",
    status: "in_progress",
    conversationId: "conv-1",
    expiresAt: "2027-01-01T00:00:00Z",
    createdAt: "2026-11-10T00:00:00Z",
    updatedAt: "2026-11-26T00:00:00Z",
  },
];

const noop = () => {};
const noopAsync = async () => {};

describe("PartnerOverview", () => {
  it("renders compact page header, 4 overview metrics, and single preference CTA when unconfigured", () => {
    const html = renderToStaticMarkup(
      createElement(PartnerOverview, {
        user: sampleUser,
        profile: completeProfile,
        preferences: unconfiguredPrefs,
        bookmarks: [savedBusinessNoImage],
        onNavigate: noop,
        onOpenConversation: noop,
        onToggleBookmark: noopAsync,
        pendingSlug: null,
      }),
    );

    expect(html).toContain("Dashboard Mitra");
    expect(html).toContain("Temukan dan kelola peluang kemitraan bisnis Anda.");
    expect(html).toContain("Jelajahi UMKM");
    expect(html).not.toContain("Selamat datang kembali");
    expect(html).not.toContain("Master Taxonomy");

    expect(html).toContain("Bisnis Tersimpan");
    expect(html).toContain("Menunggu Respons");
    expect(html).toContain("Kemitraan Aktif");
    expect(html).toContain("Preferensi Kemitraan");
    expect(html).toContain("Belum diatur");

    // Strictly one "Atur Preferensi" button when preferences are not configured
    const prefCtaMatches = html.match(/Atur Preferensi/g) ?? [];
    expect(prefCtaMatches.length).toBe(1);
  });

  it("shows active preferences metric and matched UMKM in full PartnerOverview", () => {
    const html = renderToStaticMarkup(
      createElement(PartnerOverview, {
        user: sampleUser,
        profile: completeProfile,
        preferences: configuredPrefs,
        bookmarks: [savedBusinessNoImage],
        matches: sampleMatches,
        onNavigate: noop,
        onOpenConversation: noop,
        onToggleBookmark: noopAsync,
        pendingSlug: null,
      }),
    );

    expect(html).toContain("Aktif");
    expect(html).toContain("2 sektor");
    expect(html).toContain("Bandung");
    expect(html).toContain("88% cocok");
  });

  it("renders real recommended UMKM and explanations when preferences are configured", () => {
    const html = renderToStaticMarkup(
      createElement(PartnerMatchingSection, {
        hasPreferences: true,
        items: sampleMatches.items,
        loading: false,
        error: null,
        savedSlugs: new Set(["warung-kopi-lokal"]),
        pendingSlug: null,
        onNavigate: noop,
        onToggleBookmark: noopAsync,
        onRequestCollab: noop,
      }),
    );

    expect(html).toContain("Warung Kopi Lokal");
    expect(html).toContain("88% cocok");
    expect(html).toContain("Sektor Target Sesuai");
    expect(html).toContain("Ajukan Kolaborasi");
    expect(html).toContain("Lihat Profil");
  });

  it("renders error alert with retry when matching request fails", () => {
    const html = renderToStaticMarkup(
      createElement(PartnerMatchingSection, {
        hasPreferences: true,
        items: [],
        loading: false,
        error: "Server tidak merespons.",
        savedSlugs: new Set<string>(),
        pendingSlug: null,
        onNavigate: noop,
        onToggleBookmark: noopAsync,
        onRequestCollab: noop,
        onRetry: noop,
      }),
    );

    expect(html).toContain("Rekomendasi belum dapat dimuat");
    expect(html).toContain("Server tidak merespons.");
    expect(html).toContain("Coba lagi");
  });

  it("renders compact saved businesses list with initials fallback when no image is available", () => {
    const html = renderToStaticMarkup(
      createElement(PartnerSavedListSection, {
        bookmarks: [savedBusinessNoImage],
        pendingSlug: null,
        onNavigate: noop,
        onToggleBookmark: noopAsync,
      }),
    );

    expect(html).toContain("Bisnis Tersimpan");
    expect(html).toContain("Lihat Semua");
    expect(html).toContain("Warung Kopi Lokal");
    expect(html).toContain("WK");
    expect(html).toContain("Lihat Profil");
  });

  it("renders collaboration overview with pending and ongoing statuses", () => {
    const html = renderToStaticMarkup(
      createElement(PartnerCollaborationOverview, {
        currentUserId: sampleUser.id,
        items: sampleCollaborations,
        loading: false,
        error: null,
        onRetry: noop,
        onNavigate: noop,
        onOpenConversation: noop,
      }),
    );

    expect(html).toContain("Ringkasan Kolaborasi");
    expect(html).toContain("Warung Kopi Lokal");
    expect(html).toContain("Menunggu Respons");
    expect(html).toContain("Tinjau");
    expect(html).toContain("Nara Studio");
    expect(html).toContain("Berlangsung");
    expect(html).toContain("Pesan");
  });
});
