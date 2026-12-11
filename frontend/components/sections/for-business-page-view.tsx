import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  ClipboardList,
  Handshake,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  PanelsTopLeft,
  Sparkles,
  Store,
  TrendingUp,
} from "lucide-react";
import { Container } from "@/components/ui/container";
import { BusinessMonogram } from "@/components/business/business-monogram";
import {
  businessAge,
  formatSeekingLabel,
  resolveBusinessCover,
} from "@/lib/business";
import { ROUTES } from "@/lib/constants";
import type { BmcEntry, Business, BusinessMilestone } from "@/types/business";

const DASHBOARD_SIDEBAR_PRIMARY = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Profil Bisnis", icon: Store, active: false },
  { label: "Cerita Usaha", icon: BookOpen, active: false },
  { label: "Business Model Canvas", icon: PanelsTopLeft, active: false },
] as const;

const DASHBOARD_SIDEBAR_GROWTH = [
  { label: "Peluang Kemitraan", icon: Handshake },
  { label: "Permintaan Kolaborasi", icon: ClipboardList },
  { label: "Pesan", icon: MessageSquare },
  { label: "Analitik Profil", icon: TrendingUp },
  { label: "Lumora AI", icon: Sparkles },
] as const;

const PROFILE_HIGHLIGHTS = [
  "Identitas usaha, kategori, lokasi, dan tahun berdiri yang terstruktur.",
  "Cerita usaha yang menjelaskan latar belakang dan nilai produk Anda.",
  "Kebutuhan kemitraan yang spesifik agar mitra memahami dukungan yang dicari.",
  "Tautan profil publik siap dibagikan ke calon mitra maupun jaringan bisnis.",
] as const;

const FALLBACK_MILESTONES: BusinessMilestone[] = [
  {
    year: 2022,
    title: "Memulai produksi skala rumahan",
    description:
      "Membangun resep inti dan melayani pesanan awal dari pelanggan sekitar.",
  },
  {
    year: 2023,
    title: "Membuka gerai dan kanal daring",
    description:
      "Menambah titik penjualan langsung serta pemesanan rutin untuk pelanggan lokal.",
  },
  {
    year: 2024,
    title: "Memperluas kapasitas tim produksi",
    description:
      "Menstandarkan alur produksi harian untuk memenuhi permintaan pelanggan tetap.",
  },
  {
    year: 2025,
    title: "Membuka peluang kemitraan distribusi",
    description:
      "Menyusun profil bisnis lengkap untuk menjajaki kolaborasi ke area yang lebih luas.",
  },
];

interface BmcSlotDefinition {
  key:
    | "partners"
    | "activities"
    | "resources"
    | "value"
    | "relationships"
    | "channels"
    | "customers"
    | "costs"
    | "revenue";
  indonesianLabel: string;
  englishLabel: string;
  fallbackValue: string;
}

const BMC_DEFINITIONS: Record<BmcSlotDefinition["key"], BmcSlotDefinition> = {
  partners: {
    key: "partners",
    indonesianLabel: "Mitra Utama",
    englishLabel: "Key Partners",
    fallbackValue:
      "Pemasok bahan baku lokal, penyedia kemasan, dan mitra pengiriman regional.",
  },
  activities: {
    key: "activities",
    indonesianLabel: "Aktivitas Utama",
    englishLabel: "Key Activities",
    fallbackValue:
      "Produksi harian, kontrol kualitas bahan, serta pengelolaan pesanan ritel dan B2B.",
  },
  resources: {
    key: "resources",
    indonesianLabel: "Sumber Daya Utama",
    englishLabel: "Key Resources",
    fallbackValue:
      "Tim produksi terlatih, peralatan operasional, resep terstandar, dan basis pelanggan tetap.",
  },
  value: {
    key: "value",
    indonesianLabel: "Proposisi Nilai",
    englishLabel: "Value Propositions",
    fallbackValue:
      "Produk berkualitas konsisten dengan bahan lokal pilihan dan layanan yang responsif.",
  },
  relationships: {
    key: "relationships",
    indonesianLabel: "Hubungan Pelanggan",
    englishLabel: "Customer Relationships",
    fallbackValue:
      "Pelayanan langsung di gerai, komunikasi berkala via pesan, dan layanan pesanan khusus.",
  },
  channels: {
    key: "channels",
    indonesianLabel: "Saluran",
    englishLabel: "Channels",
    fallbackValue:
      "Gerai fisik, media sosial, pemesanan pesan singkat, dan suplai ke mitra lokal.",
  },
  customers: {
    key: "customers",
    indonesianLabel: "Segmen Pelanggan",
    englishLabel: "Customer Segments",
    fallbackValue:
      "Pelanggan individu sekitar, keluarga urban, serta kedai atau pelaku usaha lokal.",
  },
  costs: {
    key: "costs",
    indonesianLabel: "Struktur Biaya",
    englishLabel: "Cost Structure",
    fallbackValue:
      "Pembelian bahan baku, tenaga kerja produksi, utilitas tempat usaha, dan kemasan.",
  },
  revenue: {
    key: "revenue",
    indonesianLabel: "Sumber Pendapatan",
    englishLabel: "Revenue Streams",
    fallbackValue:
      "Penjualan harian langsung, paket pesanan berkala, dan kerja sama suplai mitra.",
  },
};

const PARTNERSHIP_CAPABILITIES = [
  "Mempublikasikan kebutuhan kemitraan yang relevan pada profil bisnis.",
  "Menerima permintaan kolaborasi terstruktur dari akun Mitra Bisnis.",
  "Berkomunikasi langsung di menu Pesan secara terpisah dari persetujuan proposal.",
  "Meninjau, menerima, atau menolak pengajuan serta memantau riwayat kemitraan.",
] as const;

const ANALYTICS_EXAMPLE_METRICS = [
  { label: "Tayangan katalog", value: "340" },
  { label: "Kunjungan profil", value: "92" },
  { label: "Disimpan mitra", value: "14" },
  { label: "Permintaan kolaborasi", value: "3" },
] as const;

function normalizeBmcSlot(label: string): BmcSlotDefinition["key"] | null {
  const norm = label.toLowerCase().trim();
  if (norm.includes("mitra") || norm.includes("partner")) return "partners";
  if (
    norm.includes("aktivitas") ||
    norm.includes("activity") ||
    norm.includes("kegiatan")
  ) {
    return "activities";
  }
  if (norm.includes("sumber daya") || norm.includes("resource")) {
    return "resources";
  }
  if (
    norm.includes("proposisi") ||
    norm.includes("value") ||
    norm.includes("nilai")
  ) {
    return "value";
  }
  if (
    norm.includes("hubungan") ||
    norm.includes("relationship") ||
    norm.includes("relasi")
  ) {
    return "relationships";
  }
  if (
    norm.includes("saluran") ||
    norm.includes("channel") ||
    norm.includes("distribusi")
  ) {
    return "channels";
  }
  if (
    norm.includes("segmen") ||
    norm.includes("customer") ||
    norm.includes("pelanggan") ||
    norm.includes("target")
  ) {
    return "customers";
  }
  if (
    norm.includes("biaya") ||
    norm.includes("cost") ||
    norm.includes("pengeluaran")
  ) {
    return "costs";
  }
  if (
    norm.includes("pendapatan") ||
    norm.includes("revenue") ||
    norm.includes("pemasukan") ||
    norm.includes("penjualan")
  ) {
    return "revenue";
  }
  return null;
}

function buildBmcBlockMap(entries?: BmcEntry[]) {
  const mapped: Partial<Record<BmcSlotDefinition["key"], string>> = {};
  let filledFromReal = 0;

  for (const entry of entries ?? []) {
    if (!entry.label?.trim() || !entry.value?.trim()) continue;
    const key = normalizeBmcSlot(entry.label);
    if (key && !mapped[key]) {
      mapped[key] = entry.value.trim();
      filledFromReal += 1;
    }
  }

  const resolved = {} as Record<
    BmcSlotDefinition["key"],
    {
      indonesianLabel: string;
      englishLabel: string;
      value: string;
    }
  >;

  (Object.keys(BMC_DEFINITIONS) as Array<BmcSlotDefinition["key"]>).forEach(
    (key) => {
      const def = BMC_DEFINITIONS[key];
      resolved[key] = {
        indonesianLabel: def.indonesianLabel,
        englishLabel: def.englishLabel,
        value: mapped[key] || def.fallbackValue,
      };
    },
  );

  return { blocks: resolved, usesRealData: filledFromReal >= 5 };
}

function pickFeaturedBusiness(businesses: Business[]): Business | null {
  if (businesses.length === 0) return null;

  return [...businesses].sort((a, b) => {
    const score = (biz: Business) => {
      let total = 0;
      if (resolveBusinessCover(biz.slug, biz.coverImage, biz.name)) total += 3;
      if (biz.milestones?.length) total += 2;
      if (biz.bmc?.length) total += 3;
      if (biz.seeking?.length) total += 2;
      if (biz.story?.trim()) total += 1;
      return total;
    };
    return score(b) - score(a);
  })[0];
}

function BmcCell({
  indonesianLabel,
  englishLabel,
  value,
  highlighted = false,
  className = "",
}: {
  indonesianLabel: string;
  englishLabel: string;
  value: string;
  highlighted?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`flex h-full flex-col rounded-[8px] border p-4 ${
        highlighted
          ? "border-[#123C30]/35 bg-[#F4F7F4]"
          : "border-[#E1E4DE] bg-white"
      } ${className}`}
    >
      <div>
        <p className="text-[14px] font-semibold leading-snug text-[#171717]">
          {indonesianLabel}
        </p>
        <p className="mt-0.5 text-[12px] text-[#626760]">{englishLabel}</p>
      </div>
      <p className="mt-3 text-[13px] leading-[1.6] text-[#454A46]">{value}</p>
    </div>
  );
}

export function ForBusinessPageView({
  businesses,
}: {
  businesses: Business[];
}) {
  const featured = pickFeaturedBusiness(businesses);
  const featuredCover = featured
    ? resolveBusinessCover(featured.slug, featured.coverImage, featured.name)
    : "/asset%20lumora/arunika%20bakery.jpg";

  const featuredSeeking = (featured?.seeking ?? [])
    .map((need) => formatSeekingLabel(need))
    .filter(Boolean)
    .slice(0, 3);

  const milestones =
    featured?.milestones && featured.milestones.length >= 2
      ? featured.milestones.slice(0, 4)
      : FALLBACK_MILESTONES;
  const usingRealMilestones = Boolean(
    featured?.milestones && featured.milestones.length >= 2,
  );

  const { blocks: bmc, usesRealData: usingRealBmc } = buildBmcBlockMap(
    featured?.bmc,
  );

  const exampleProfileHref = featured
    ? ROUTES.business(featured.slug)
    : ROUTES.explore;

  return (
    <div className="bg-[#F3F2EA] text-[#171717]">
      {/* 1. Editorial Product Hero (Warm Ivory, No Wave Separator) */}
      <section className="bg-[#F3F2EA] py-16 sm:py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-14">
            <div className="max-w-xl">
              <p className="text-[14px] font-medium text-[#123C30]">
                Untuk UMKM Indonesia
              </p>
              <h1 className="mt-4 text-balance text-[36px] font-semibold leading-[1.12] tracking-[-0.02em] text-[#171717] sm:text-[44px] lg:text-[52px]">
                Perkenalkan usahamu kepada lebih banyak orang.
              </h1>
              <p className="mt-5 text-[16px] leading-[1.7] text-[#626760]">
                Bangun profil bisnis profesional, ceritakan perjalanan usahamu,
                dan buka peluang kemitraan baru bersama LUMORA.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={ROUTES.registerUmkm}
                  className="inline-flex h-11 items-center justify-center rounded-[8px] bg-[#123C30] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#0D2E25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
                >
                  Buat profil bisnis
                </Link>
                <Link
                  href={ROUTES.howItWorks}
                  className="inline-flex h-11 items-center justify-center rounded-[8px] border border-[#CFD5CE] bg-white px-5 text-[14px] font-medium text-[#171717] transition-colors hover:border-[#B8C2B8] hover:bg-[#F7F8F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
                >
                  Lihat cara kerja
                </Link>
              </div>
            </div>

            {/* Right: Faithful Read-Only Preview of the Redesigned UMKM Dashboard */}
            <div
              aria-label="Contoh tampilan dashboard UMKM LUMORA"
              className="overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-white"
            >
              <div className="grid sm:grid-cols-[172px_minmax(0,1fr)]">
                {/* Redesigned Dark Green Sidebar */}
                <div className="hidden flex-col bg-[#123C30] p-3.5 text-white sm:flex">
                  <div className="flex items-center gap-2 px-1.5 pb-4">
                    <Image
                      src="/img/logo-symbol.png"
                      alt="LUMORA"
                      width={20}
                      height={20}
                      className="size-5 shrink-0 object-contain"
                    />
                    <span className="text-[13px] font-semibold tracking-tight text-white">
                      LUMORA
                    </span>
                  </div>

                  <p className="px-2 text-[10px] font-medium text-white/55">
                    Menu utama
                  </p>
                  <ul className="mt-1.5 space-y-0.5">
                    {DASHBOARD_SIDEBAR_PRIMARY.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li
                          key={item.label}
                          className={`flex items-center gap-2 rounded-[6px] px-2 py-1.5 text-[12px] ${
                            item.active
                              ? "bg-white/15 font-medium text-white"
                              : "text-white/75"
                          }`}
                        >
                          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </li>
                      );
                    })}
                  </ul>

                  <p className="mt-4 px-2 text-[10px] font-medium text-white/55">
                    Pengembangan bisnis
                  </p>
                  <ul className="mt-1.5 space-y-0.5">
                    {DASHBOARD_SIDEBAR_GROWTH.map((item) => {
                      const Icon = item.icon;
                      return (
                        <li
                          key={item.label}
                          className="flex items-center gap-2 rounded-[6px] px-2 py-1.5 text-[12px] text-white/75"
                        >
                          <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{item.label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Redesigned Neutral Topbar & Workspace Content */}
                <div className="flex flex-col bg-[#F7F8F5]">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E1E4DE] bg-white px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Image
                        src="/img/logo-symbol.png"
                        alt="LUMORA"
                        width={18}
                        height={18}
                        className="size-[18px] shrink-0 object-contain sm:hidden"
                      />
                      <span className="text-[13px] font-semibold text-[#171717]">
                        Dashboard
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-[6px] border border-[#E1E4DE] bg-[#F7F8F5] px-2 py-0.5 text-[11px] font-medium text-[#626760]">
                        Contoh tampilan
                      </span>
                      <Bell
                        className="size-3.5 text-[#626760]"
                        aria-hidden="true"
                      />
                      <span className="flex size-6 items-center justify-center rounded-full bg-[#123C30] text-[10px] font-semibold text-white">
                        UM
                      </span>
                    </div>
                  </div>

                  <div className="space-y-4 p-4 sm:p-5">
                    <div>
                      <p className="text-[12px] text-[#626760]">
                        Ringkasan ruang kerja UMKM
                      </p>
                      <p className="mt-0.5 text-[16px] font-semibold text-[#171717]">
                        {featured?.name || "Usaha Lokal Indonesia"}
                      </p>
                    </div>

                    {/* Compact neutral summary strip */}
                    <div className="grid grid-cols-3 divide-x divide-[#E1E4DE] rounded-[8px] border border-[#E1E4DE] bg-white">
                      <div className="p-3">
                        <p className="text-[11px] text-[#626760]">Status profil</p>
                        <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#171717]">
                          <span
                            className="size-1.5 rounded-full bg-emerald-600"
                            aria-hidden="true"
                          />
                          Publik
                        </p>
                      </div>
                      <div className="p-3">
                        <p className="text-[11px] text-[#626760]">Kelengkapan</p>
                        <p className="mt-1 text-[13px] font-semibold tabular-nums text-[#171717]">
                          4 / 4 bagian
                        </p>
                      </div>
                      <div className="p-3">
                        <p className="text-[11px] text-[#626760]">Kemitraan</p>
                        <p className="mt-1 text-[13px] font-semibold text-[#171717]">
                          Terbuka
                        </p>
                      </div>
                    </div>

                    {/* Profile readiness checklist */}
                    <div className="rounded-[8px] border border-[#E1E4DE] bg-white p-3.5">
                      <p className="text-[12px] font-semibold text-[#171717]">
                        Bagian profil siap ditinjau mitra
                      </p>
                      <ul className="mt-2.5 grid grid-cols-2 gap-2 text-[12px] text-[#626760]">
                        <li className="flex items-center gap-1.5">
                          <Check
                            className="size-3.5 shrink-0 text-[#123C30]"
                            aria-hidden="true"
                          />
                          <span>Profil Bisnis</span>
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Check
                            className="size-3.5 shrink-0 text-[#123C30]"
                            aria-hidden="true"
                          />
                          <span>Cerita Usaha</span>
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Check
                            className="size-3.5 shrink-0 text-[#123C30]"
                            aria-hidden="true"
                          />
                          <span>Model Canvas</span>
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Check
                            className="size-3.5 shrink-0 text-[#123C30]"
                            aria-hidden="true"
                          />
                          <span>Kebutuhan Mitra</span>
                        </li>
                      </ul>
                    </div>

                    {/* Analytics & AI shortcut info */}
                    <div className="flex items-center justify-between rounded-[8px] border border-[#E1E4DE] bg-white px-3.5 py-2.5 text-[12px]">
                      <span className="text-[#626760]">
                        Tersedia asisten <strong className="font-medium text-[#171717]">Lumora AI</strong> untuk menyusun draf
                      </span>
                      <span className="font-medium text-[#123C30]">Siap</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Profil Bisnis (Reversed 2-Column Composition) */}
      <section className="border-t border-[#E1E4DE] bg-white py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            {/* Left: Public Business Profile Preview */}
            <div className="order-2 lg:order-1 lg:col-span-7">
              <div className="overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-white">
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#ECEEE7]">
                  <Image
                    src={featuredCover || "/asset%20lumora/arunika%20bakery.jpg"}
                    alt={
                      featured
                        ? `Foto sampul usaha ${featured.name}`
                        : "Contoh suasana usaha UMKM Indonesia"
                    }
                    fill
                    unoptimized
                    sizes="(min-width: 1024px) 660px, 100vw"
                    className="object-cover"
                    style={{
                      objectPosition: featured?.coverPosition ?? "center",
                    }}
                  />
                </div>

                <div className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      {featured?.logo ? (
                        <div className="relative size-12 shrink-0 overflow-hidden rounded-[8px] border border-[#E1E4DE] bg-white">
                          <Image
                            src={featured.logo}
                            alt={`Logo ${featured.name}`}
                            fill
                            unoptimized
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                      ) : (
                        <BusinessMonogram
                          name={featured?.name || "Arunika Bakery"}
                          className="size-12 shrink-0 rounded-[8px] text-base"
                        />
                      )}

                      <div>
                        <h3 className="text-[20px] font-semibold leading-tight text-[#171717]">
                          {featured?.name || "Contoh Profil UMKM"}
                        </h3>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-[#626760]">
                          <span className="font-medium text-[#123C30]">
                            {featured?.category || "F&B"}
                          </span>
                          <span aria-hidden="true">&middot;</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5" aria-hidden="true" />
                            <span>{featured?.location || "Bandung"}</span>
                          </span>
                          {featured?.foundedYear ? (
                            <>
                              <span aria-hidden="true">&middot;</span>
                              <span>
                                Berdiri {featured.foundedYear} (
                                {businessAge(featured.foundedYear)})
                              </span>
                            </>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    <Link
                      href={exampleProfileHref}
                      className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#E1E4DE] bg-[#F7F8F5] px-3.5 text-[13px] font-medium text-[#123C30] transition-colors hover:border-[#C5CCC4] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
                    >
                      <span>{featured ? "Lihat profil publik" : "Jelajahi profil"}</span>
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="mt-5 space-y-3 border-t border-[#E1E4DE] pt-5">
                    <div>
                      <p className="text-[12px] font-medium text-[#626760]">
                        Deskripsi usaha
                      </p>
                      <p className="mt-1 text-[14px] leading-[1.65] text-[#171717]">
                        {featured?.description ||
                          "Usaha lokal yang menghadirkan produk harian berkualitas dengan bahan pilihan dan sistem produksi terstandar."}
                      </p>
                    </div>

                    {featured?.story?.trim() ? (
                      <div>
                        <p className="text-[12px] font-medium text-[#626760]">
                          Cerita usaha
                        </p>
                        <p className="mt-1 line-clamp-3 text-[14px] leading-[1.65] text-[#626760]">
                          {featured.story}
                        </p>
                      </div>
                    ) : null}
                  </div>

                  {featuredSeeking.length > 0 ? (
                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#E1E4DE] pt-4">
                      <span className="text-[12px] font-medium text-[#626760]">
                        Kebutuhan kemitraan:
                      </span>
                      {featuredSeeking.map((need) => (
                        <span
                          key={need}
                          className="inline-flex items-center rounded-[6px] border border-[#E1E4DE] bg-[#F7F8F5] px-2.5 py-1 text-[12px] font-medium text-[#171717]"
                        >
                          {need}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Right: Section Explanation */}
            <div className="order-1 lg:order-2 lg:col-span-5">
              <p className="text-[14px] font-medium text-[#123C30]">
                Profil Bisnis
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
                Satu profil untuk memperkenalkan seluruh usahamu.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#626760]">
                Satukan informasi penting tentang usaha Anda dalam satu halaman
                publik yang rapi, sehingga calon mitra bisa memahami konteks
                bisnis tanpa harus membaca dokumen terpisah.
              </p>

              <ul className="mt-7 space-y-3.5 border-t border-[#E1E4DE] pt-6">
                {PROFILE_HIGHLIGHTS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-[14px] leading-[1.65] text-[#454A46]"
                  >
                    <Check
                      className="mt-1 size-4 shrink-0 text-[#123C30]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      {/* 3. Business Journey (Full-Width Horizontal Editorial Timeline) */}
      <section className="border-t border-[#E1E4DE] bg-[#F3F2EA] py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-[14px] font-medium text-[#123C30]">
                Business Journey
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
                Dokumentasikan setiap langkah pertumbuhan.
              </h2>
              <p className="mt-3 text-[16px] leading-[1.7] text-[#626760]">
                Tunjukkan bagaimana usahamu berkembang dari waktu ke waktu agar
                calon mitra melihat konsistensi dan kesiapan operasionalmu.
              </p>
            </div>
            <span className="shrink-0 text-[13px] text-[#626760]">
              {usingRealMilestones && featured
                ? `Data publik: ${featured.name}`
                : "Contoh format perjalanan usaha"}
            </span>
          </div>

          <ol className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-4 lg:gap-0">
            {milestones.map((milestone, idx) => (
              <li
                key={`${milestone.year}-${milestone.title}-${idx}`}
                className="relative border-l border-[#CFD5CE] pl-6 lg:border-l-0 lg:border-t lg:border-[#CFD5CE] lg:pl-0 lg:pr-8 lg:pt-8"
              >
                <span
                  aria-hidden="true"
                  className="absolute -left-[5px] top-1 size-2.5 rounded-full bg-[#123C30] ring-4 ring-[#F3F2EA] lg:-top-[5px] lg:left-0"
                />
                <p className="text-[14px] font-semibold tabular-nums text-[#123C30]">
                  {milestone.year}
                </p>
                <h3 className="mt-2 text-[17px] font-semibold leading-snug text-[#171717]">
                  {milestone.title}
                </h3>
                {milestone.description ? (
                  <p className="mt-2 text-[14px] leading-[1.65] text-[#626760]">
                    {milestone.description}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* 4. Business Model Canvas (True Conventional 9-Block Arrangement) */}
      <section className="border-t border-[#E1E4DE] bg-white py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-[14px] font-medium text-[#123C30]">
                Business Model Canvas
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
                Lihat cara bisnis bekerja dalam satu kanvas utuh.
              </h2>
              <p className="mt-3 text-[16px] leading-[1.7] text-[#626760]">
                Susun sembilan blok model bisnis standar agar siapa pun dapat
                memahami operasional, nilai jual, pelanggan, dan struktur usaha
                Anda dengan cepat.
              </p>
            </div>
            <span className="shrink-0 text-[13px] text-[#626760]">
              {usingRealBmc && featured
                ? `Data publik: ${featured.name}`
                : "Contoh struktur 9 blok BMC"}
            </span>
          </div>

          {/* Desktop 9-Block Conventional Layout (lg+) */}
          <div className="mt-10 hidden lg:block">
            <div className="grid grid-cols-5 grid-rows-2 gap-3">
              <BmcCell
                indonesianLabel={bmc.partners.indonesianLabel}
                englishLabel={bmc.partners.englishLabel}
                value={bmc.partners.value}
                className="col-start-1 row-span-2"
              />
              <BmcCell
                indonesianLabel={bmc.activities.indonesianLabel}
                englishLabel={bmc.activities.englishLabel}
                value={bmc.activities.value}
                className="col-start-2 row-start-1"
              />
              <BmcCell
                indonesianLabel={bmc.resources.indonesianLabel}
                englishLabel={bmc.resources.englishLabel}
                value={bmc.resources.value}
                className="col-start-2 row-start-2"
              />
              <BmcCell
                indonesianLabel={bmc.value.indonesianLabel}
                englishLabel={bmc.value.englishLabel}
                value={bmc.value.value}
                highlighted
                className="col-start-3 row-span-2"
              />
              <BmcCell
                indonesianLabel={bmc.relationships.indonesianLabel}
                englishLabel={bmc.relationships.englishLabel}
                value={bmc.relationships.value}
                className="col-start-4 row-start-1"
              />
              <BmcCell
                indonesianLabel={bmc.channels.indonesianLabel}
                englishLabel={bmc.channels.englishLabel}
                value={bmc.channels.value}
                className="col-start-4 row-start-2"
              />
              <BmcCell
                indonesianLabel={bmc.customers.indonesianLabel}
                englishLabel={bmc.customers.englishLabel}
                value={bmc.customers.value}
                className="col-start-5 row-span-2"
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <BmcCell
                indonesianLabel={bmc.costs.indonesianLabel}
                englishLabel={bmc.costs.englishLabel}
                value={bmc.costs.value}
              />
              <BmcCell
                indonesianLabel={bmc.revenue.indonesianLabel}
                englishLabel={bmc.revenue.englishLabel}
                value={bmc.revenue.value}
              />
            </div>
          </div>

          {/* Mobile & Tablet Readable Stacked Layout (< lg) */}
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:hidden">
            <BmcCell
              indonesianLabel={bmc.value.indonesianLabel}
              englishLabel={bmc.value.englishLabel}
              value={bmc.value.value}
              highlighted
              className="sm:col-span-2"
            />
            <BmcCell
              indonesianLabel={bmc.customers.indonesianLabel}
              englishLabel={bmc.customers.englishLabel}
              value={bmc.customers.value}
            />
            <BmcCell
              indonesianLabel={bmc.relationships.indonesianLabel}
              englishLabel={bmc.relationships.englishLabel}
              value={bmc.relationships.value}
            />
            <BmcCell
              indonesianLabel={bmc.channels.indonesianLabel}
              englishLabel={bmc.channels.englishLabel}
              value={bmc.channels.value}
            />
            <BmcCell
              indonesianLabel={bmc.activities.indonesianLabel}
              englishLabel={bmc.activities.englishLabel}
              value={bmc.activities.value}
            />
            <BmcCell
              indonesianLabel={bmc.resources.indonesianLabel}
              englishLabel={bmc.resources.englishLabel}
              value={bmc.resources.value}
            />
            <BmcCell
              indonesianLabel={bmc.partners.indonesianLabel}
              englishLabel={bmc.partners.englishLabel}
              value={bmc.partners.value}
            />
            <BmcCell
              indonesianLabel={bmc.costs.indonesianLabel}
              englishLabel={bmc.costs.englishLabel}
              value={bmc.costs.value}
            />
            <BmcCell
              indonesianLabel={bmc.revenue.indonesianLabel}
              englishLabel={bmc.revenue.englishLabel}
              value={bmc.revenue.value}
            />
          </div>
        </Container>
      </section>

      {/* 5. Data & Perkembangan (Analytics Product Showcase) */}
      <section className="border-t border-[#E1E4DE] bg-[#F3F2EA] py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <p className="text-[14px] font-medium text-[#123C30]">
                Analitik Profil
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
                Pahami bagaimana bisnismu ditemukan.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#626760]">
                Pantau berapa kali profilmu tampil di katalog, dikunjungi,
                disimpan oleh calon mitra, hingga menghasilkan permintaan
                kolaborasi.
              </p>
              <p className="mt-4 border-t border-[#E1E4DE] pt-4 text-[14px] leading-[1.65] text-[#626760]">
                Analitik di LUMORA mencerminkan aktivitas penemuan profil bisnis,
                bukan evaluasi laporan keuangan, penilaian kelayakan investasi,
                atau jaminan tercapainya kemitraan.
              </p>
            </div>

            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E4DE] px-5 py-3.5">
                  <div>
                    <p className="text-[14px] font-semibold text-[#171717]">
                      Ringkasan Analitik Profil (30 hari)
                    </p>
                    <p className="text-[12px] text-[#626760]">
                      Aktivitas penemuan profil di katalog LUMORA
                    </p>
                  </div>
                  <span className="rounded-[6px] border border-[#E1E4DE] bg-[#F7F8F5] px-2.5 py-0.5 text-[12px] font-medium text-[#626760]">
                    Contoh tampilan analitik
                  </span>
                </div>

                {/* Supported Analytics Metrics */}
                <div className="grid grid-cols-2 divide-y divide-[#E1E4DE] border-b border-[#E1E4DE] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  {ANALYTICS_EXAMPLE_METRICS.map((metric) => (
                    <div key={metric.label} className="p-4">
                      <p className="text-[12px] text-[#626760]">
                        {metric.label}
                      </p>
                      <p className="mt-1.5 text-[24px] font-semibold tabular-nums text-[#171717]">
                        {metric.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Clean Visit Trend & Profile Completeness */}
                <div className="grid gap-6 p-5 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
                  <div>
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-[#171717]">
                        Tren kunjungan profil
                      </span>
                      <span className="text-[#626760]">7h · 30h · 90h</span>
                    </div>
                    <div className="mt-3 rounded-[8px] border border-[#E1E4DE] bg-[#FAFBF9] p-3">
                      <svg
                        viewBox="0 0 320 88"
                        className="h-20 w-full"
                        role="img"
                        aria-label="Ilustrasi grafik tren kunjungan profil"
                      >
                        <line
                          x1="0"
                          y1="22"
                          x2="320"
                          y2="22"
                          stroke="#E1E4DE"
                          strokeWidth="1"
                        />
                        <line
                          x1="0"
                          y1="52"
                          x2="320"
                          y2="52"
                          stroke="#E1E4DE"
                          strokeWidth="1"
                        />
                        <line
                          x1="0"
                          y1="82"
                          x2="320"
                          y2="82"
                          stroke="#E1E4DE"
                          strokeWidth="1"
                        />
                        <polyline
                          fill="none"
                          stroke="#123C30"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          points="8,70 52,62 96,56 140,60 184,42 228,36 272,28 312,20"
                        />
                        <circle cx="312" cy="20" r="3.5" fill="#123C30" />
                      </svg>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-[8px] border border-[#E1E4DE] bg-[#FAFBF9] p-4">
                    <div>
                      <p className="text-[12px] font-medium text-[#626760]">
                        Kelengkapan profil
                      </p>
                      <p className="mt-1 text-[24px] font-semibold tabular-nums text-[#171717]">
                        85%
                      </p>
                      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#E1E4DE]">
                        <div className="h-full w-[85%] rounded-full bg-[#123C30]" />
                      </div>
                    </div>
                    <p className="mt-3 text-[12px] leading-[1.55] text-[#626760]">
                      Profil yang lengkap membantu mitra memahami usaha Anda
                      lebih cepat.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 6. Lumora AI (Reversed 2-Column Conversational Showcase) */}
      <section className="border-t border-[#E1E4DE] bg-white py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            {/* Left: Conversational Lumora AI Product Showcase */}
            <div className="order-2 lg:order-1 lg:col-span-7">
              <div className="overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E4DE] px-5 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <Image
                      src="/img/logo-symbol.png"
                      alt="LUMORA"
                      width={22}
                      height={22}
                      className="size-[22px] shrink-0 object-contain"
                    />
                    <div>
                      <p className="text-[14px] font-semibold leading-tight text-[#171717]">
                        Lumora AI
                      </p>
                      <p className="text-[12px] text-[#626760]">
                        Asisten penyusun profil di dashboard UMKM
                      </p>
                    </div>
                  </div>
                  <span className="rounded-[6px] border border-[#E1E4DE] bg-[#F7F8F5] px-2.5 py-0.5 text-[12px] font-medium text-[#626760]">
                    Contoh ilustrasi percakapan
                  </span>
                </div>

                <div className="space-y-5 p-5 sm:p-6">
                  {/* User message */}
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-[12px] bg-[#E9EFEB] px-4 py-3 text-[14px] leading-[1.6] text-[#171717]">
                      Usaha kami bakery rumahan di Bandung sejak 2021. Kami
                      memproduksi sourdough dan pastry tanpa pengawet, dan
                      sedang mencari mitra distribusi untuk kafe di luar kota.
                    </div>
                  </div>

                  {/* Assistant message + Inline Structured Draft Preview */}
                  <div className="flex items-start gap-3">
                    <Image
                      src="/img/logo-symbol.png"
                      alt="LUMORA"
                      width={20}
                      height={20}
                      className="mt-1 size-5 shrink-0 object-contain"
                    />
                    <div className="min-w-0 flex-1 space-y-3.5">
                      <p className="text-[14px] leading-[1.65] text-[#171717]">
                        Terima kasih atas ceritanya. Saya telah menyusun draf
                        awal berdasarkan fakta yang Anda sampaikan untuk Anda
                        tinjau sebelum diterapkan ke formulir:
                      </p>

                      {/* Inline Draft Preview matching Dashboard Lumora AI */}
                      <div className="rounded-[8px] border border-[#E1E4DE] bg-[#FAFBF9] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E4DE] pb-2.5">
                          <p className="text-[13px] font-semibold text-[#171717]">
                            Pratinjau Draf Bisnis
                          </p>
                          <span className="text-[12px] text-[#626760]">
                            Belum disimpan
                          </span>
                        </div>

                        <div className="mt-3 space-y-2.5 text-[13px]">
                          <div>
                            <p className="font-medium text-[#123C30]">
                              Ringkasan Profil Bisnis
                            </p>
                            <p className="mt-0.5 leading-[1.6] text-[#454A46]">
                              Usaha bakery artisan asal Bandung yang berdiri
                              sejak 2021 dengan fokus produksi sourdough dan
                              pastry tanpa pengawet untuk pelanggan ritel dan
                              kafe.
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {[
                              "Profil Bisnis",
                              "Cerita Usaha",
                              "Business Model Canvas",
                              "Peluang Kemitraan",
                            ].map((sec) => (
                              <span
                                key={sec}
                                className="rounded-[6px] border border-[#E1E4DE] bg-white px-2 py-0.5 text-[11px] font-medium text-[#171717]"
                              >
                                {sec}
                              </span>
                            ))}
                          </div>
                        </div>

                        <p className="mt-3 border-t border-[#E1E4DE] pt-2.5 text-[12px] text-[#626760]">
                          Di dashboard, Anda dapat meninjau isi draf lalu
                          memilih menerapkan ke formulir dan menyimpannya secara
                          manual.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-[#E1E4DE] bg-[#F7F8F5] px-5 py-3 text-[12px] leading-[1.55] text-[#626760]">
                  Lumora AI tidak pernah mempublikasikan data secara otomatis.
                  Pemilik usaha meninjau, mengedit, dan menyimpan setiap bagian
                  sebelum profil ditampilkan ke publik.
                </div>
              </div>
            </div>

            {/* Right: Section Explanation */}
            <div className="order-1 lg:order-2 lg:col-span-5">
              <p className="text-[14px] font-medium text-[#123C30]">
                Lumora AI
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
                Mulai dari cerita sederhana. Susun menjadi profil bisnis.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#626760]">
                Tidak perlu bingung memulai dari lembar kosong. Ceritakan
                usahamu lewat percakapan biasa, lalu Lumora AI membantu
                merapikannya menjadi draf profil, cerita usaha, Business Model
                Canvas, dan kebutuhan kemitraan.
              </p>
              <p className="mt-4 text-[14px] leading-[1.65] text-[#626760]">
                Setiap hasil tetap berada di bawah kendalimu. Kamu bisa
                merevisi isi draf kapan saja sebelum menerapkannya ke formulir
                dan menyimpannya.
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* 7. Peluang Kemitraan & Kolaborasi Showcase */}
      <section className="border-t border-[#E1E4DE] bg-[#F3F2EA] py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <p className="text-[14px] font-medium text-[#123C30]">
                Kemitraan &amp; Kolaborasi
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
                Buka kesempatan untuk kerja sama baru.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#626760]">
                Cantumkan kebutuhan kemitraan yang relevan agar calon mitra tahu
                dukungan apa yang sedang kamu cari, lalu kelola setiap
                percakapan dan pengajuan langsung dari satu tempat.
              </p>

              <ul className="mt-7 space-y-3.5 border-t border-[#E1E4DE] pt-6">
                {PARTNERSHIP_CAPABILITIES.map((cap) => (
                  <li
                    key={cap}
                    className="flex items-start gap-3 text-[14px] leading-[1.65] text-[#454A46]"
                  >
                    <Check
                      className="mt-1 size-4 shrink-0 text-[#123C30]"
                      aria-hidden="true"
                    />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Right: Compact Collaboration Request & Messaging Preview */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E4DE] bg-[#F7F8F5] px-5 py-3.5">
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[#171717]">
                    <ClipboardList
                      className="size-4 text-[#123C30]"
                      aria-hidden="true"
                    />
                    <span>Permintaan Kolaborasi Masuk</span>
                  </div>
                  <span className="rounded-[6px] border border-[#E1E4DE] bg-white px-2.5 py-0.5 text-[12px] font-medium text-[#626760]">
                    Contoh ilustrasi kolaborasi
                  </span>
                </div>

                <div className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[16px] font-semibold text-[#171717]">
                        Penawaran Kerja Sama Distribusi Regional
                      </p>
                      <p className="mt-1 text-[13px] text-[#626760]">
                        Pengirim: Organisasi Mitra Distribusi &middot; Jenis:
                        Kemitraan Distribusi
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#92400E]">
                      <span
                        className="size-2 rounded-full bg-amber-500"
                        aria-hidden="true"
                      />
                      Menunggu tinjauan
                    </span>
                  </div>

                  <p className="mt-4 text-[14px] leading-[1.65] text-[#454A46]">
                    Kami melihat profil usaha Anda di katalog LUMORA dan
                    tertarik membahas peluang suplai produk untuk jaringan ritel
                    lokal kami.
                  </p>

                  {/* Non-interactive visual representation of supported owner actions */}
                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#E1E4DE] pt-4 text-[12px]">
                    <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#E1E4DE] bg-white px-3 py-1.5 font-medium text-[#171717]">
                      <MessageSquare className="size-3.5" aria-hidden="true" />
                      Kirim Pesan
                    </span>
                    <span className="inline-flex items-center rounded-[6px] border border-[#E1E4DE] bg-white px-3 py-1.5 font-medium text-[#991B1B]">
                      Tolak
                    </span>
                    <span className="inline-flex items-center rounded-[6px] bg-[#123C30] px-3 py-1.5 font-medium text-white">
                      Terima Pengajuan
                    </span>
                  </div>
                </div>

                <div className="border-t border-[#E1E4DE] bg-[#FAFBF9] px-5 py-3.5 text-[13px] leading-[1.6] text-[#626760]">
                  Pemilik UMKM dapat membuka percakapan terlebih dahulu melalui
                  menu <strong className="font-medium text-[#171717]">Pesan</strong>{" "}
                  sebelum memutuskan menerima atau menolak pengajuan kolaborasi.
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 8. Strong Final CTA (Restrained Forest Green Band) */}
      <section className="bg-[#123C30] py-20 text-white lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-balance text-[28px] font-semibold leading-[1.16] tracking-[-0.015em] text-white sm:text-[34px] lg:text-[40px]">
                Saatnya usahamu lebih mudah ditemukan.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#DCE9DF]">
                Bangun profil bisnis, ceritakan perjalanan usahamu, dan buka
                peluang kemitraan bersama LUMORA.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                href={ROUTES.registerUmkm}
                className="inline-flex h-11 items-center justify-center rounded-[8px] bg-[#B7DF68] px-5 text-[14px] font-medium text-[#123C30] transition-colors hover:bg-[#A6D155] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B7DF68]"
              >
                Buat profil bisnis
              </Link>
              <Link
                href={exampleProfileHref}
                className="inline-flex h-11 items-center justify-center rounded-[8px] border border-white/30 bg-transparent px-5 text-[14px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B7DF68]"
              >
                Lihat contoh profil
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
