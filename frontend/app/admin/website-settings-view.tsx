"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Info } from "lucide-react";
import { SITE } from "@/lib/constants";
import { primaryNav, footerColumns, legalNav } from "@/data/navigation";
import type { AdminOverview } from "@/lib/api";
import {
  AdminPageHeader,
  AdminSettingsRow,
  AdminSettingsSection,
  AdminTabs,
} from "@/components/admin";

type SettingsTab = "general" | "branding" | "seo" | "navigation";

interface BrandLogoAsset {
  name: string;
  path: string;
  purpose: string;
  usage: string;
  darkBackground?: boolean;
}

const BRAND_LOGOS: BrandLogoAsset[] = [
  {
    name: "Logo Utama",
    path: "/img/logo-nav.png",
    purpose: "Logo daun dan kata LUMORA untuk latar belakang terang.",
    usage: "Navbar publik dan header umum",
  },
  {
    name: "Logo Putih",
    path: "/img/logo-light.png",
    purpose: "Varian putih untuk kontras optimal di latar hijau gelap.",
    usage: "Sidebar dashboard dan footer",
    darkBackground: true,
  },
  {
    name: "Simbol Daun",
    path: "/img/logo-symbol.png",
    purpose: "Simbol ringkas untuk ruang terbatas dan mode ikon.",
    usage: "Sidebar diciutkan dan ikon aplikasi",
  },
  {
    name: "Logo Lengkap",
    path: "/img/logo-full.png",
    purpose: "Logo resmi dengan tagline lengkap.",
    usage: "Dokumen resmi dan materi publikasi",
  },
];

const BRAND_COLORS = [
  { name: "Brand Primary", hex: "#123C30", swatchClass: "bg-[#123C30]" },
  { name: "Brand Accent", hex: "#AEDB70", swatchClass: "bg-[#AEDB70]" },
  {
    name: "Background",
    hex: "#F7F8F5",
    swatchClass: "bg-[#F7F8F5] border border-[#E3E7E2]",
  },
];

export default function WebsiteSettingsView({
  overview,
}: {
  overview?: AdminOverview;
} = {}) {
  void overview;
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Pengaturan Website"
        description="Informasi identitas situs, metadata pencarian, dan struktur navigasi publik LUMORA."
      />

      <div className="flex items-start gap-2.5 rounded-lg border border-[#E3E7E2] bg-white px-4 py-3 text-xs text-[#5C6B63]">
        <Info
          className="mt-0.5 size-4 shrink-0 text-[#123C30]"
          aria-hidden="true"
        />
        <p className="leading-relaxed">
          Pengaturan global pada halaman ini bersifat baca-saja dan dikelola melalui konfigurasi rilis aplikasi. Untuk mengubah konten halaman beranda secara langsung, gunakan menu{" "}
          <strong className="font-medium text-[#172720]">
            Manajemen Beranda
          </strong>
          .
        </p>
      </div>

      <AdminTabs<SettingsTab>
        ariaLabel="Kategori pengaturan website"
        value={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: "general", label: "Umum" },
          { value: "branding", label: "Identitas Brand" },
          { value: "seo", label: "SEO & Metadata" },
          { value: "navigation", label: "Navigasi & Footer" },
        ]}
      />

      {activeTab === "general" ? (
        <AdminSettingsSection
          title="Informasi Umum Website"
          description="Parameter identitas utama yang digunakan di seluruh halaman publik LUMORA."
        >
          <AdminSettingsRow
            label="Nama Platform"
            description="Ditampilkan pada judul halaman, navigasi, dan hak cipta situs."
          >
            <span className="font-medium text-[#172720]">{SITE.name}</span>
          </AdminSettingsRow>

          <AdminSettingsRow
            label="Tagline"
            description="Kalimat singkat yang menggambarkan peran platform bagi UMKM."
          >
            <span>{SITE.positioning}</span>
          </AdminSettingsRow>

          <AdminSettingsRow
            label="Kategori Layanan"
            description="Klasifikasi layanan yang ditampilkan pada ringkasan situs."
          >
            <span>{SITE.category}</span>
          </AdminSettingsRow>

          <AdminSettingsRow
            label="Bahasa Utama"
            description="Bahasa antarmuka standar untuk pengunjung dan pengguna terdaftar."
          >
            <span>Bahasa Indonesia (id)</span>
          </AdminSettingsRow>

          <AdminSettingsRow
            label="Batas Unggahan Media"
            description="Ketentuan ukuran dan format gambar pada formulir profil dan CMS."
          >
            <span>Maksimal 5 MB · JPEG, PNG, WebP, GIF</span>
          </AdminSettingsRow>
        </AdminSettingsSection>
      ) : null}

      {activeTab === "branding" ? (
        <div className="space-y-4">
          <AdminSettingsSection
            title="Warna & Tipografi"
            description="Standar identitas visual yang diterapkan pada website publik dan dashboard."
          >
            <AdminSettingsRow label="Palet Warna Utama">
              <div className="flex flex-wrap items-center gap-4">
                {BRAND_COLORS.map((color) => (
                  <div
                    key={color.hex}
                    className="inline-flex items-center gap-2 text-xs"
                  >
                    <span
                      aria-hidden="true"
                      className={`size-4 rounded-sm ${color.swatchClass}`}
                    />
                    <span className="font-medium text-[#172720]">
                      {color.name}
                    </span>
                    <span className="tabular-nums text-[#5C6B63]">
                      {color.hex}
                    </span>
                  </div>
                ))}
              </div>
            </AdminSettingsRow>

            <AdminSettingsRow label="Tipografi Antarmuka">
              <span className="text-[13px]">Geist Sans & Poppins</span>
            </AdminSettingsRow>
          </AdminSettingsSection>

          <AdminSettingsSection
            title="Varian Logo Resmi"
            description="Daftar logo aktif yang digunakan di seluruh permukaan aplikasi."
          >
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              {BRAND_LOGOS.map((logo) => (
                <div
                  key={logo.path}
                  className="overflow-hidden rounded-lg border border-[#E3E7E2] bg-white"
                >
                  <div
                    className={`flex aspect-16/10 items-center justify-center border-b border-[#E3E7E2] p-5 ${
                      logo.darkBackground ? "bg-[#123C30]" : "bg-[#F7F8F5]"
                    }`}
                  >
                    <Image
                      src={logo.path}
                      alt={logo.name}
                      width={200}
                      height={60}
                      unoptimized
                      className="max-h-11 w-auto object-contain"
                    />
                  </div>
                  <div className="space-y-1 p-3.5">
                    <h3 className="text-[13px] font-medium text-[#172720]">
                      {logo.name}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#5C6B63]">
                      {logo.purpose}
                    </p>
                    <p className="pt-1 text-[11px] font-medium text-[#123C30]">
                      {logo.usage}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </AdminSettingsSection>
        </div>
      ) : null}

      {activeTab === "seo" ? (
        <div className="space-y-4">
          <AdminSettingsSection
            title="Metadata Pencarian"
            description="Informasi default yang dibaca mesin pencari dan kartu pratinjau tautan."
          >
            <AdminSettingsRow label="Judul Utama">
              <span className="font-medium">
                LUMORA | Cerita Bisnis, Peluang Nyata
              </span>
            </AdminSettingsRow>
            <AdminSettingsRow label="Format Judul Sub-halaman">
              <span>Nama Halaman | LUMORA</span>
            </AdminSettingsRow>
            <AdminSettingsRow label="Deskripsi Situs">
              <p className="text-[13px] leading-relaxed text-[#5C6B63]">
                Temukan UMKM Indonesia, pelajari perjalanan usahanya, dan mulai
                percakapan dengan pemilik bisnis melalui LUMORA.
              </p>
            </AdminSettingsRow>
          </AdminSettingsSection>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-lg border border-[#E3E7E2] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#172720]">
                Pratinjau Hasil Pencarian
              </h3>
              <p className="mt-0.5 text-xs text-[#5C6B63]">
                Simulasi tampilan tautan LUMORA di halaman hasil pencarian.
              </p>
              <div className="mt-4 space-y-1.5 rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] p-4">
                <div className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-[#123C30] p-1">
                    <Image
                      src="/img/logo-symbol.png"
                      alt=""
                      width={12}
                      height={16}
                      unoptimized
                      className="h-3.5 w-auto object-contain brightness-0 invert"
                    />
                  </span>
                  <div className="leading-tight">
                    <span className="block text-xs font-medium text-[#172720]">
                      LUMORA
                    </span>
                    <span className="block text-[11px] text-[#5C6B63]">
                      https://lumora.id
                    </span>
                  </div>
                </div>
                <p className="text-[15px] font-medium text-[#1a0dab]">
                  LUMORA | Cerita Bisnis, Peluang Nyata
                </p>
                <p className="text-xs leading-relaxed text-[#5C6B63]">
                  Temukan UMKM Indonesia, pelajari perjalanan usahanya, dan
                  mulai percakapan dengan pemilik bisnis melalui LUMORA.
                </p>
              </div>
            </section>

            <section className="rounded-lg border border-[#E3E7E2] bg-white p-5">
              <h3 className="text-sm font-semibold text-[#172720]">
                Pratinjau Kartu Tautan Sosial
              </h3>
              <p className="mt-0.5 text-xs text-[#5C6B63]">
                Simulasi pratinjau saat tautan situs dibagikan melalui pesan atau media sosial.
              </p>
              <div className="mt-4 overflow-hidden rounded-lg border border-[#E3E7E2] bg-white">
                <div className="relative aspect-16/9 w-full bg-[#123C30]">
                  <Image
                    src="/img/lumora-social-banner.png"
                    alt="Banner pratinjau tautan LUMORA"
                    fill
                    unoptimized
                    sizes="(min-width: 1024px) 45vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="space-y-1 p-3.5">
                  <span className="text-[11px] uppercase tracking-wider text-[#5C6B63]">
                    lumora.id
                  </span>
                  <p className="text-xs font-semibold text-[#172720]">
                    LUMORA | Cerita Bisnis, Peluang Nyata
                  </p>
                  <p className="line-clamp-2 text-xs text-[#5C6B63]">
                    {SITE.category}
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {activeTab === "navigation" ? (
        <div className="space-y-4">
          <AdminSettingsSection
            title="Navigasi Header Publik"
            description={`${primaryNav.length} tautan utama yang tampil pada bagian atas website.`}
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#E3E7E2] bg-[#F7F8F5]/70 text-[11px] font-medium uppercase tracking-wider text-[#5C6B63]">
                    <th scope="col" className="w-12 py-2.5 pl-5 pr-2">
                      No
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Label Menu
                    </th>
                    <th scope="col" className="px-3 py-2.5">
                      Tujuan
                    </th>
                    <th scope="col" className="py-2.5 pl-3 pr-5 text-right">
                      Tautan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E7E2]">
                  {primaryNav.map((item, idx) => (
                    <tr key={item.href}>
                      <td className="py-3 pl-5 pr-2 text-xs tabular-nums text-[#5C6B63]">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-3 font-medium text-[#172720]">
                        {item.label}
                      </td>
                      <td className="px-3 py-3 text-xs text-[#5C6B63]">
                        {item.href}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <Link
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#123C30] hover:underline"
                        >
                          <span>Buka</span>
                          <ExternalLink
                            className="size-3"
                            aria-hidden="true"
                          />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminSettingsSection>

          <AdminSettingsSection
            title="Struktur Footer & Kebijakan"
            description="Susunan kolom tautan dan halaman kebijakan pada bagian bawah website."
          >
            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              {footerColumns.map((col) => (
                <div
                  key={col.title}
                  className="rounded-lg border border-[#E3E7E2] bg-[#F7F8F5]/60 p-4"
                >
                  <h3 className="border-b border-[#E3E7E2] pb-2 text-xs font-semibold text-[#172720]">
                    {col.title}
                  </h3>
                  <ul className="mt-2.5 space-y-1.5">
                    {col.items.map((sub) => (
                      <li
                        key={sub.label}
                        className="flex items-center justify-between gap-2 text-xs text-[#5C6B63]"
                      >
                        <span>{sub.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4 px-5 py-3.5 text-xs text-[#5C6B63]">
              <span className="font-medium text-[#172720]">
                Tautan Kebijakan:
              </span>
              {legalNav.map((legal) => (
                <Link
                  key={legal.href}
                  href={legal.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#123C30] hover:underline"
                >
                  <span>{legal.label}</span>
                  <ExternalLink className="size-3" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </AdminSettingsSection>
        </div>
      ) : null}
    </div>
  );
}
