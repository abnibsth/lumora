import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { User } from "@/types/user";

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

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    className,
  }: {
    src: string;
    alt: string;
    className?: string;
  }) => createElement("img", { src, alt, className }),
}));

import {
  formatPartnershipLabel,
  formatUserRoleLabel,
  PARTNERSHIP_FILTER_OPTIONS,
} from "@/components/admin";
import BusinessManagementView from "./business-management-view";
import BusinessPartnershipsView from "./business-partnerships-view";
import BusinessStoriesView from "./business-stories-view";
import FaqManagementView from "./faq-management-view";
import MediaLibraryView from "./media-library-view";
import UserManagementView from "./user-management-view";
import WebsiteSettingsView from "./website-settings-view";

const sampleAdmin: User = {
  id: "u-admin-1",
  name: "Administrator LUMORA",
  email: "admin@lumora.id",
  role: "admin",
  emailVerified: true,
  createdAt: "2026-01-10T00:00:00Z",
};

describe("Admin formatters", () => {
  it("maps raw taxonomy enum codes to readable Indonesian labels", () => {
    expect(formatPartnershipLabel("PRODUCT_DISTRIBUTION")).toBe(
      "Mitra Distribusi",
    );
    expect(formatPartnershipLabel("MARKETING_CO_BRANDING")).toBe(
      "Mitra Proyek",
    );
    expect(formatPartnershipLabel("RAW_MATERIAL_SUPPLY")).toBe(
      "Pasokan Bahan Baku",
    );
    expect(formatPartnershipLabel("CUSTOM_NEW_OPTION")).toBe(
      "Custom New Option",
    );
  });

  it("maps user roles to readable labels", () => {
    expect(formatUserRoleLabel("admin")).toBe("Administrator");
    expect(formatUserRoleLabel("umkm")).toBe("Pelaku UMKM");
    expect(formatUserRoleLabel("mitra")).toBe("Mitra");
  });

  it("never exposes raw enum identifiers in partnership filter dropdown labels", () => {
    for (const option of PARTNERSHIP_FILTER_OPTIONS) {
      expect(option.label).not.toMatch(/^[A-Z0-9_]+$/);
    }
  });
});

describe("Redesigned Super Admin Views", () => {
  it("renders Manajemen UMKM and Verifikasi Bisnis with dedicated headings and clean controls", () => {
    const umkmHtml = renderToStaticMarkup(
      createElement(BusinessManagementView, { mode: "umkm" }),
    );
    expect(umkmHtml).toContain(">Manajemen UMKM<");
    expect(umkmHtml).toContain("Semua Aktif");
    expect(umkmHtml).toContain("Terbit");
    expect(umkmHtml).toContain("Draft");
    expect(umkmHtml).toContain("Diarsipkan");
    expect(umkmHtml).not.toContain("Profil non-arsip di DB");
    expect(umkmHtml).not.toContain("Discovery Hub");

    const verifyHtml = renderToStaticMarkup(
      createElement(BusinessManagementView, { mode: "verification" }),
    );
    expect(verifyHtml).toContain(">Verifikasi Bisnis<");
    expect(verifyHtml).toContain("Menunggu Verifikasi");
    expect(verifyHtml).not.toContain("Direktori &amp; Manajemen UMKM");
  });

  it("renders Peluang & Mitra with readable taxonomy filters and without server labels", () => {
    const html = renderToStaticMarkup(createElement(BusinessPartnershipsView));

    expect(html).toContain(">Peluang &amp; Mitra<");
    expect(html).toContain(">Mitra Distribusi<");
    expect(html).not.toContain(">PRODUCT_DISTRIBUTION<");
    expect(html).not.toContain(">MARKETING_CO_BRANDING<");
    expect(html).not.toContain("Katalog Terfilter (Server)");
  });

  it("renders Pengguna & Role as a user directory without developer jargon", () => {
    const html = renderToStaticMarkup(
      createElement(UserManagementView, { user: sampleAdmin }),
    );

    expect(html).toContain(">Pengguna &amp; Role<");
    expect(html).toContain("Direktori Pengguna");
    expect(html).toContain("Hak Akses Peran");
    expect(html).not.toContain("PostgreSQL");
    expect(html).not.toContain("RequireAdmin");
    expect(html).not.toContain("GET /api/v1/auth/me");
  });

  it("renders Cerita Usaha without decorative metric cards or server labels", () => {
    const html = renderToStaticMarkup(createElement(BusinessStoriesView));

    expect(html).toContain(">Cerita Usaha<");
    expect(html).toContain("Memiliki Cerita");
    expect(html).toContain("Memiliki Linimasa");
    expect(html).not.toContain("Katalog Terfilter (Server)");
    expect(html).not.toContain("Rerata");
  });

  it("renders FAQ cleanly without PRD references or irrelevant KPI cards", () => {
    const html = renderToStaticMarkup(createElement(FaqManagementView));

    expect(html).toContain(">FAQ<");
    expect(html).toContain("Apa itu LUMORA?");
    expect(html).toContain("Pratinjau Publik");
    expect(html).not.toContain("PRD 10.12");
    expect(html).not.toContain("Rerata Panjang Jawaban");
    expect(html).not.toContain("Radix Accordion");
  });

  it("renders Media Library with object-contain for brand logos and dark background for knockout logo", () => {
    const html = renderToStaticMarkup(createElement(MediaLibraryView));

    expect(html).toContain(">Media Library<");
    expect(html).toContain("Unggah Media");
    expect(html).toContain("object-contain p-5");
    expect(html).toContain("bg-[#123C30]");
    expect(html).not.toContain("Penyimpanan: Hybrid");
    expect(html).not.toContain("Estimasi Ukuran Storage");
  });

  it("renders Pengaturan Website without developer infrastructure, env vars, or file paths", () => {
    const html = renderToStaticMarkup(createElement(WebsiteSettingsView));

    expect(html).toContain(">Pengaturan Website<");
    expect(html).toContain("Umum");
    expect(html).toContain("Identitas Brand");
    expect(html).toContain("SEO &amp; Metadata");
    expect(html).toContain("Navigasi &amp; Footer");
    expect(html).not.toContain("Infrastruktur Server &amp; API");
    expect(html).not.toContain("INTERNAL_API_URL");
    expect(html).not.toContain("BACKEND_URL");
    expect(html).not.toContain("frontend/lib/constants.ts");
    expect(html).not.toContain("media.go");
  });
});
