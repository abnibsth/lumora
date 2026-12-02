"use client";

import { ArrowRight } from "lucide-react";
import type { AdminOverview } from "@/lib/api";
import { AdminMetricCard, AdminPageHeader } from "@/components/admin";
import { useAdminNav } from "./admin-shell";
import {
  AdminRecentBusinessesTable,
  AdminRegistrationChart,
  formatAdminNumber,
  type AdminRecentBusiness,
} from "./dashboard-sections";

interface DashboardViewProps {
  overview: AdminOverview;
  referenceDate?: Date;
}

export default function DashboardView({
  overview,
  referenceDate,
}: DashboardViewProps) {
  const { navigateToView, overview: liveOverview } = useAdminNav();
  const activeOverview = liveOverview ?? overview;
  const { metrics, registrationGrowth, recentBusinesses } = activeOverview;

  const draftCount = Math.max(
    0,
    metrics.totalBusinesses - metrics.publishedBusinesses,
  );
  const hasPendingVerification = metrics.unverifiedPublishedBusinesses > 0;

  const kpiCards = [
    {
      label: "Pengguna UMKM",
      value: formatAdminNumber(metrics.totalUmkmUsers),
      meta: "Akun pelaku usaha terdaftar",
      accent: false,
    },
    {
      label: "Pengguna Mitra",
      value: formatAdminNumber(metrics.totalMitraUsers),
      meta: "Akun mitra kolaborasi terdaftar",
      accent: false,
    },
    {
      label: "Profil Bisnis",
      value: formatAdminNumber(metrics.totalBusinesses),
      meta:
        draftCount > 0
          ? `${formatAdminNumber(metrics.publishedBusinesses)} terbit · ${formatAdminNumber(draftCount)} draft`
          : `${formatAdminNumber(metrics.publishedBusinesses)} terbit di katalog`,
      accent: false,
    },
    {
      label: "Menunggu Verifikasi",
      value: formatAdminNumber(metrics.unverifiedPublishedBusinesses),
      meta: hasPendingVerification
        ? "Profil terbit perlu ditinjau"
        : "Semua profil terbit terverifikasi",
      accent: hasPendingVerification,
    },
  ];

  function handleInspectBusiness(business: AdminRecentBusiness) {
    const isUnverifiedPublished =
      business.status === "published" && !business.verified;
    if (isUnverifiedPublished) {
      navigateToView("verification", {
        filter: "unverified",
        search: business.name,
      });
    } else {
      navigateToView("umkm", {
        filter: null,
        search: business.name,
      });
    }
  }

  return (
    <div className="space-y-4">
      {/* 1. Compact Page Header */}
      <AdminPageHeader
        title="Dashboard"
        description="Ringkasan aktivitas dan pengelolaan platform LUMORA."
      />

      {/* 2. Four Compact KPI Cards */}
      <section
        aria-label="Ringkasan Metrik Platform"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {kpiCards.map((card) => (
          <AdminMetricCard
            key={card.label}
            label={card.label}
            value={card.value}
            meta={card.meta}
            indicatorTone={card.accent ? "warning" : undefined}
          />
        ))}
      </section>

      {/* 3. Compact Operational Review Queue */}
      <section
        aria-label="Antrean Operasional"
        className="flex flex-col gap-3 rounded-lg border border-[#E3E7E2] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className={`mt-1.5 size-2 shrink-0 rounded-full ${
              hasPendingVerification ? "bg-amber-500" : "bg-[#123C30]"
            }`}
          />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[#172720]">
              {hasPendingVerification
                ? `${formatAdminNumber(metrics.unverifiedPublishedBusinesses)} profil bisnis menunggu verifikasi`
                : "Tidak ada antrean verifikasi saat ini"}
            </h2>
            <p className="mt-0.5 text-xs text-[#5C6B63]">
              {hasPendingVerification
                ? "Profil berikut sudah terbit di katalog publik dan memerlukan peninjauan administrator."
                : "Seluruh profil bisnis yang terbit di katalog publik sudah terverifikasi."}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasPendingVerification ? (
            <button
              type="button"
              id="admin-btn-review-unverified"
              onClick={() => navigateToView("verification")}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#123C30] px-3.5 text-[13px] font-medium text-white transition-colors hover:bg-[#0D2E25] focus-visible:outline-2 focus-visible:outline-[#123C30]"
            >
              <span>Tinjau Verifikasi</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigateToView("umkm")}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-[13px] font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] focus-visible:outline-2 focus-visible:outline-[#123C30]"
            >
              <span>Buka Manajemen UMKM</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* 4. Analytics Chart & Recent Business Profiles Table */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        <AdminRegistrationChart
          registrationGrowth={registrationGrowth}
          referenceDate={referenceDate}
        />
        <AdminRecentBusinessesTable
          recentBusinesses={recentBusinesses}
          totalBusinesses={metrics.totalBusinesses}
          onManageAll={() => navigateToView("umkm")}
          onInspectBusiness={handleInspectBusiness}
        />
      </div>
    </div>
  );
}
