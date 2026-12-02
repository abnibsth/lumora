"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { ArrowUpRight, ExternalLink, Handshake, X } from "lucide-react";
import { BUSINESS_CATEGORIES } from "@/types/business";
import {
  fetchAdminBusinessDetail,
  fetchAdminBusinesses,
  type AdminBusinessDetail,
  type AdminBusinessItem,
  type AdminOverview,
} from "@/lib/api";
import { ROUTES } from "@/lib/constants";
import { cleanBmc, cleanSeeking } from "@/lib/profile-presentation";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AdminDataTable,
  AdminDetailDrawer,
  AdminEmptyState,
  AdminFilterDropdown,
  AdminPageHeader,
  AdminPagination,
  AdminSearchInput,
  AdminStatusIndicator,
  AdminTableToolbar,
  AdminTabs,
  PARTNERSHIP_FILTER_OPTIONS,
  formatAdminCount,
  formatPartnershipLabel,
} from "@/components/admin";

interface BusinessPartnershipsViewProps {
  overview?: AdminOverview;
}

type ScopeTab = "all" | "has_seeking";

const PAGE_LIMIT = 10;

const CATEGORY_OPTIONS = [
  { value: "Semua", label: "Semua kategori" },
  ...BUSINESS_CATEGORIES.map((cat) => ({ value: cat, label: cat })),
];

export default function BusinessPartnershipsView({
  overview,
}: BusinessPartnershipsViewProps = {}) {
  void overview;

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [scopeTab, setScopeTab] = useState<ScopeTab>("all");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [selectedNeed, setSelectedNeed] = useState("all");
  const [page, setPage] = useState(1);

  const [businesses, setBusinesses] = useState<AdminBusinessItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailBusiness, setDetailBusiness] =
    useState<AdminBusinessDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const effectiveSeeking =
    selectedNeed !== "all"
      ? selectedNeed
      : scopeTab === "has_seeking"
        ? "has_seeking"
        : undefined;

  const loadBusinesses = useCallback(async () => {
    requestIdRef.current += 1;
    const currentId = requestIdRef.current;
    setLoading(true);
    setError(null);

    const res = await fetchAdminBusinesses({
      q: debouncedSearch.trim() || undefined,
      category: selectedCategory !== "Semua" ? selectedCategory : undefined,
      status: "published",
      seeking: effectiveSeeking,
      page,
      limit: PAGE_LIMIT,
    });

    if (currentId !== requestIdRef.current) return;

    if (!res.ok || !res.data) {
      setError(res.error || "Gagal memuat katalog kebutuhan kemitraan UMKM.");
      setBusinesses([]);
      setTotalCount(0);
      setLoading(false);
      return;
    }

    setBusinesses(res.data.items);
    setTotalCount(res.data.total);
    setLoading(false);
  }, [debouncedSearch, selectedCategory, effectiveSeeking, page]);

  useEffect(() => {
    void loadBusinesses();
  }, [loadBusinesses]);

  const openDetailDrawer = async (item: AdminBusinessItem) => {
    setDrawerOpen(true);
    setDetailLoading(true);
    setDetailBusiness(null);

    const res = await fetchAdminBusinessDetail(item.id, item.slug);
    if (res.ok && res.data) {
      setDetailBusiness(res.data);
    }
    setDetailLoading(false);
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_LIMIT));

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
      selectedCategory !== "Semua" ||
      selectedNeed !== "all" ||
      scopeTab !== "all",
  );

  const handleResetFilters = () => {
    setSearchTerm("");
    setDebouncedSearch("");
    setSelectedCategory("Semua");
    setSelectedNeed("all");
    setScopeTab("all");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Peluang & Mitra"
        description="Tinjau kebutuhan kemitraan yang dibuka oleh profil UMKM terbit di katalog publik. Daftar akun mitra dapat diakses melalui menu Pengguna & Role."
        meta={
          !loading ? (
            <span className="tabular-nums">
              {formatAdminCount(totalCount)} profil terbit
            </span>
          ) : null
        }
      />

      <AdminTabs<ScopeTab>
        ariaLabel="Filter ketersediaan kebutuhan kemitraan"
        value={scopeTab}
        onChange={(next) => {
          setScopeTab(next);
          if (next === "all") setSelectedNeed("all");
          setPage(1);
        }}
        tabs={[
          { value: "all", label: "Semua Profil Terbit" },
          { value: "has_seeking", label: "Membuka Kemitraan" },
        ]}
      />

      <AdminTableToolbar
        actions={
          hasActiveFilters ? (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#5C6B63] transition-colors hover:bg-[#EDF4EE] hover:text-[#172720]"
            >
              <X className="size-3.5" aria-hidden="true" />
              <span>Reset filter</span>
            </button>
          ) : null
        }
      >
        <AdminSearchInput
          id="admin-partnerships-search"
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="Cari nama usaha, kategori, kota, atau pemilik..."
        />

        <AdminFilterDropdown
          id="admin-partnerships-category"
          label="Filter kategori bisnis"
          value={selectedCategory}
          onChange={(next) => {
            setSelectedCategory(next);
            setPage(1);
          }}
          options={CATEGORY_OPTIONS}
        />

        <AdminFilterDropdown
          id="admin-partnerships-need"
          label="Filter jenis kebutuhan kemitraan"
          value={selectedNeed}
          onChange={(next) => {
            setSelectedNeed(next);
            if (next !== "all") {
              setScopeTab("has_seeking");
            }
            setPage(1);
          }}
          options={PARTNERSHIP_FILTER_OPTIONS}
        />
      </AdminTableToolbar>

      <AdminDataTable
        error={error}
        onRetry={() => void loadBusinesses()}
        footer={
          <AdminPagination
            page={page}
            totalPages={totalPages}
            totalItems={totalCount}
            pageSize={PAGE_LIMIT}
            currentCount={businesses.length}
            itemLabel="profil UMKM"
            loading={loading}
            onPageChange={setPage}
          />
        }
      >
        <table className="w-full min-w-[740px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-[#E3E7E2] bg-[#F7F8F5]/70 text-[11px] font-medium uppercase tracking-wider text-[#5C6B63]">
              <th scope="col" className="py-3 pl-5 pr-3">
                Bisnis
              </th>
              <th scope="col" className="px-3 py-3">
                Kategori & Lokasi
              </th>
              <th scope="col" className="px-3 py-3">
                Kebutuhan Kemitraan
              </th>
              <th scope="col" className="px-3 py-3">
                Tujuan Kemitraan
              </th>
              <th scope="col" className="py-3 pl-3 pr-5 text-right">
                Aksi
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E3E7E2]">
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx}>
                  <td className="py-3.5 pl-5 pr-3">
                    <Skeleton className="h-4 w-36 bg-[#F1F4F0]" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-28 bg-[#F1F4F0]" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-44 bg-[#F1F4F0]" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-48 bg-[#F1F4F0]" />
                  </td>
                  <td className="py-3.5 pl-3 pr-5 text-right">
                    <Skeleton className="ml-auto h-8 w-24 rounded-md bg-[#F1F4F0]" />
                  </td>
                </tr>
              ))
            ) : businesses.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <AdminEmptyState
                    icon={Handshake}
                    title="Tidak ada peluang kemitraan yang cocok"
                    description={
                      hasActiveFilters
                        ? "Sesuaikan pencarian atau pilihan kebutuhan kemitraan untuk melihat profil UMKM lainnya."
                        : "Belum ada profil UMKM terbit yang mencantumkan kebutuhan kemitraan."
                    }
                    action={
                      hasActiveFilters ? (
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="inline-flex h-9 items-center rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
                        >
                          Reset semua filter
                        </button>
                      ) : null
                    }
                  />
                </td>
              </tr>
            ) : (
              businesses.map((biz) => {
                const needs = cleanSeeking(biz.seeking).map(
                  formatPartnershipLabel,
                );
                const visibleNeeds = needs.slice(0, 2);
                const remainingCount = Math.max(0, needs.length - 2);

                return (
                  <tr
                    key={biz.id}
                    className="transition-colors hover:bg-[#F7F8F5]/70"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <p className="max-w-[200px] truncate font-medium text-[#172720]">
                        {biz.name}
                      </p>
                      <div className="mt-0.5">
                        {biz.verified ? (
                          <AdminStatusIndicator
                            tone="success"
                            label="Terverifikasi"
                            verifiedIcon
                          />
                        ) : (
                          <AdminStatusIndicator
                            tone="warning"
                            label="Belum diverifikasi"
                          />
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <p className="text-[13px] text-[#172720]">
                        {biz.category || "-"}
                      </p>
                      <p className="text-xs text-[#5C6B63]">
                        {biz.location || "-"}
                      </p>
                    </td>

                    <td className="px-3 py-3">
                      {needs.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {visibleNeeds.map((label) => (
                            <span
                              key={label}
                              className="rounded-md border border-[#E3E7E2] bg-[#F7F8F5] px-2 py-0.5 text-xs font-medium text-[#172720]"
                            >
                              {label}
                            </span>
                          ))}
                          {remainingCount > 0 ? (
                            <span className="text-xs text-[#5C6B63]">
                              +{remainingCount} lainnya
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-xs text-[#5C6B63]">
                          Belum dicantumkan
                        </span>
                      )}
                    </td>

                    <td className="max-w-[260px] px-3 py-3">
                      <p className="line-clamp-2 text-xs leading-relaxed text-[#5C6B63]">
                        {biz.seekingObjective?.trim() || "—"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openDetailDrawer(biz)}
                          className="inline-flex h-8 items-center rounded-md border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                        >
                          Lihat Profil
                        </button>
                        <Link
                          href={ROUTES.business(biz.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Buka halaman publik ${biz.name}`}
                          className="inline-flex size-8 items-center justify-center rounded-md border border-[#E3E7E2] bg-white text-[#5C6B63] transition-colors hover:bg-[#EDF4EE] hover:text-[#172720]"
                        >
                          <ExternalLink
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </AdminDataTable>

      <AdminDetailDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={
          detailLoading
            ? "Memuat kebutuhan kemitraan..."
            : detailBusiness?.name || "Detail Kebutuhan Kemitraan"
        }
        description={
          detailBusiness
            ? `${detailBusiness.category} · ${detailBusiness.location || "-"}`
            : undefined
        }
        headerActions={
          detailBusiness ? (
            <Link
              href={ROUTES.business(detailBusiness.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
            >
              <span>Halaman Publik</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null
        }
      >
        {detailLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-16 w-full bg-[#F1F4F0]" />
            <Skeleton className="h-24 w-full bg-[#F1F4F0]" />
          </div>
        ) : detailBusiness ? (
          <div className="space-y-5 text-sm">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                Kebutuhan Kemitraan yang Dicari
              </h3>
              {cleanSeeking(detailBusiness.seeking).length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {cleanSeeking(detailBusiness.seeking).map((need) => (
                    <span
                      key={need}
                      className="rounded-md border border-[#E3E7E2] bg-[#F7F8F5] px-2.5 py-1 text-xs font-medium text-[#172720]"
                    >
                      {formatPartnershipLabel(need)}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#5C6B63]">
                  Pemilik usaha belum mencantumkan kebutuhan kemitraan spesifik.
                </p>
              )}
            </div>

            <div className="space-y-1.5 border-t border-[#E3E7E2] pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                Tujuan Kemitraan
              </h3>
              <p className="text-[13px] leading-relaxed text-[#172720]">
                {detailBusiness.seekingObjective?.trim() ||
                  "Belum ada penjelasan tujuan kemitraan."}
              </p>
            </div>

            <div className="space-y-1.5 border-t border-[#E3E7E2] pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                Tentang Usaha
              </h3>
              <p className="text-[13px] leading-relaxed text-[#5C6B63]">
                {detailBusiness.description || "-"}
              </p>
            </div>

            {cleanBmc(detailBusiness.bmc).length > 0 ? (
              <div className="space-y-2 border-t border-[#E3E7E2] pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                  Ringkasan Model Bisnis
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {cleanBmc(detailBusiness.bmc).map((entry, idx) => (
                    <div
                      key={`${entry.label}-${idx}`}
                      className="rounded-md border border-[#E3E7E2] bg-[#F7F8F5] p-3"
                    >
                      <p className="text-xs font-medium text-[#172720]">
                        {entry.label}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C6B63]">
                        {entry.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
