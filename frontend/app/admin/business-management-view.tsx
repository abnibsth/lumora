"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Store,
  X,
} from "lucide-react";
import { BUSINESS_CATEGORIES } from "@/types/business";
import { resolveBusinessCover } from "@/lib/business";
import {
  fetchAdminBusinessDetail,
  fetchAdminBusinesses,
  setAdminBusinessVerified,
  type AdminBusinessDetail,
  type AdminBusinessItem,
  type AdminOverview,
} from "@/lib/api";
import { ROUTES } from "@/lib/constants";
import { cleanBmc, cleanSeeking } from "@/lib/profile-presentation";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AdminConfirmDialog,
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
  formatAdminCount,
  formatAdminShortDate,
  formatBusinessPublication,
  formatPartnershipLabel,
} from "@/components/admin";

interface BusinessManagementViewProps {
  mode?: "umkm" | "verification";
  overview?: AdminOverview;
  initialFilter?: string | null;
  initialSearch?: string | null;
  onClearFilter?: () => void;
  onVerificationChanged?: () => void;
}

type StatusTab = "active" | "published" | "draft" | "archived";
type VerificationTab = "unverified" | "verified" | "all";

const PAGE_LIMIT = 10;

const CATEGORY_OPTIONS = [
  { value: "Semua", label: "Semua kategori" },
  ...BUSINESS_CATEGORIES.map((cat) => ({ value: cat, label: cat })),
];

const VERIFICATION_DROPDOWN_OPTIONS = [
  { value: "all", label: "Semua status verifikasi" },
  { value: "unverified", label: "Belum diverifikasi" },
  { value: "verified", label: "Terverifikasi" },
];

export default function BusinessManagementView({
  mode = "umkm",
  overview,
  initialFilter,
  initialSearch,
  onClearFilter,
  onVerificationChanged,
}: BusinessManagementViewProps) {
  const isVerificationMode = mode === "verification";

  const [searchTerm, setSearchTerm] = useState(initialSearch ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch ?? "");
  const [selectedCategory, setSelectedCategory] = useState<string>("Semua");
  const [statusTab, setStatusTab] = useState<StatusTab>(
    isVerificationMode ? "published" : "active",
  );
  const [verificationFilter, setVerificationFilter] = useState<VerificationTab>(
    isVerificationMode || initialFilter === "unverified" ? "unverified" : "all",
  );
  const [page, setPage] = useState(1);

  const [businesses, setBusinesses] = useState<AdminBusinessItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  // Detail Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedBusinessTarget, setSelectedBusinessTarget] = useState<{
    id: string;
    slug: string;
  } | null>(null);
  const [detailBusiness, setDetailBusiness] =
    useState<AdminBusinessDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Verification mutation state
  const [confirmTarget, setConfirmTarget] = useState<{
    id: string;
    name: string;
    nextVerified: boolean;
  } | null>(null);
  const [verifyPending, setVerifyPending] = useState(false);
  const [actionNotice, setActionNotice] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  // Sync mode / initialFilter / initialSearch transitions cleanly
  const [prevMode, setPrevMode] = useState(mode);
  const [prevInitialFilter, setPrevInitialFilter] = useState(initialFilter);
  const [prevInitialSearch, setPrevInitialSearch] = useState(initialSearch);

  if (mode !== prevMode) {
    setPrevMode(mode);
    setStatusTab(mode === "verification" ? "published" : "active");
    setVerificationFilter(
      mode === "verification" || initialFilter === "unverified"
        ? "unverified"
        : "all",
    );
    setPage(1);
  }

  if (initialFilter !== prevInitialFilter) {
    setPrevInitialFilter(initialFilter);
    setVerificationFilter(
      isVerificationMode || initialFilter === "unverified"
        ? "unverified"
        : "all",
    );
    setPage(1);
  }

  if (initialSearch !== prevInitialSearch) {
    setPrevInitialSearch(initialSearch);
    const nextSearch = initialSearch ?? "";
    setSearchTerm(nextSearch);
    setDebouncedSearch(nextSearch);
    setPage(1);
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const effectiveStatus: StatusTab = isVerificationMode
    ? "published"
    : statusTab;

  const loadBusinesses = useCallback(async () => {
    requestIdRef.current += 1;
    const currentId = requestIdRef.current;
    setLoading(true);
    setError(null);

    const res = await fetchAdminBusinesses({
      q: debouncedSearch.trim() || undefined,
      category: selectedCategory !== "Semua" ? selectedCategory : undefined,
      status: effectiveStatus,
      verified: verificationFilter,
      page,
      limit: PAGE_LIMIT,
    });

    if (currentId !== requestIdRef.current) return;

    if (!res.ok || !res.data) {
      setError(res.error || "Gagal memuat daftar profil bisnis.");
      setBusinesses([]);
      setTotalCount(0);
      setLoading(false);
      return;
    }

    setBusinesses(res.data.items);
    setTotalCount(res.data.total);
    setLoading(false);
  }, [
    debouncedSearch,
    selectedCategory,
    effectiveStatus,
    verificationFilter,
    page,
  ]);

  useEffect(() => {
    void loadBusinesses();
  }, [loadBusinesses]);

  const openDetailDrawer = async (businessId: string, slug: string) => {
    setSelectedBusinessTarget({ id: businessId, slug });
    setDrawerOpen(true);
    setDetailLoading(true);
    setDetailError(null);
    setDetailBusiness(null);

    const res = await fetchAdminBusinessDetail(businessId, slug);
    if (!res.ok || !res.data) {
      setDetailError(res.error || "Gagal memuat detail profil usaha.");
      setDetailLoading(false);
      return;
    }

    setDetailBusiness(res.data);
    setDetailLoading(false);
  };

  async function handleConfirmVerify() {
    if (!confirmTarget || verifyPending) return;
    setVerifyPending(true);
    setActionNotice(null);

    const res = await setAdminBusinessVerified(
      confirmTarget.id,
      confirmTarget.nextVerified,
    );
    setVerifyPending(false);

    if (!res.ok || !res.data) {
      setActionNotice({
        tone: "error",
        message: res.error || "Gagal memperbarui status verifikasi.",
      });
      setConfirmTarget(null);
      return;
    }

    const updatedVerified = res.data.verified;
    setDetailBusiness((prev) =>
      prev && prev.id === confirmTarget.id
        ? { ...prev, verified: updatedVerified }
        : prev,
    );
    setActionNotice({
      tone: "success",
      message: updatedVerified
        ? `"${confirmTarget.name}" telah diverifikasi.`
        : `Verifikasi untuk "${confirmTarget.name}" telah dibatalkan.`,
    });
    setConfirmTarget(null);

    await loadBusinesses();
    onVerificationChanged?.();
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_LIMIT));

  const hasActiveFilters = isVerificationMode
    ? Boolean(searchTerm.trim() || selectedCategory !== "Semua")
    : Boolean(
        searchTerm.trim() ||
          selectedCategory !== "Semua" ||
          verificationFilter !== "all" ||
          statusTab !== "active",
      );

  const handleResetFilters = () => {
    setSearchTerm("");
    setDebouncedSearch("");
    setSelectedCategory("Semua");
    setStatusTab(isVerificationMode ? "published" : "active");
    setVerificationFilter(isVerificationMode ? "unverified" : "all");
    setPage(1);
    if (!isVerificationMode && onClearFilter) {
      onClearFilter();
    }
  };

  const pendingVerificationCount =
    overview?.metrics.unverifiedPublishedBusinesses;

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title={isVerificationMode ? "Verifikasi Bisnis" : "Manajemen UMKM"}
        description={
          isVerificationMode
            ? "Tinjau dan verifikasi profil UMKM yang telah terbit di katalog publik."
            : "Kelola profil usaha terdaftar, status publikasi, dan verifikasi bisnis."
        }
        meta={
          !loading ? (
            <span className="tabular-nums">
              {formatAdminCount(totalCount)} profil ditemukan
            </span>
          ) : null
        }
      />

      {actionNotice ? (
        <div
          role={actionNotice.tone === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs ${
            actionNotice.tone === "error"
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-[#E3E7E2] bg-white text-[#172720]"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {actionNotice.tone === "error" ? (
              <AlertCircle
                className="size-4 shrink-0 text-red-600"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="size-4 shrink-0 text-[#123C30]"
                aria-hidden="true"
              />
            )}
            <span>{actionNotice.message}</span>
          </span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            aria-label="Tutup pemberitahuan"
            className="text-[#5C6B63] hover:text-[#172720]"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Context-appropriate Tabs */}
      {isVerificationMode ? (
        <AdminTabs<VerificationTab>
          ariaLabel="Filter antrean verifikasi"
          value={verificationFilter}
          onChange={(next) => {
            setVerificationFilter(next);
            setPage(1);
          }}
          tabs={[
            {
              value: "unverified",
              label: "Menunggu Verifikasi",
              count:
                typeof pendingVerificationCount === "number"
                  ? pendingVerificationCount
                  : undefined,
            },
            { value: "verified", label: "Terverifikasi" },
            { value: "all", label: "Semua Profil Terbit" },
          ]}
        />
      ) : (
        <AdminTabs<StatusTab>
          ariaLabel="Filter status publikasi"
          value={statusTab}
          onChange={(next) => {
            setStatusTab(next);
            setPage(1);
          }}
          tabs={[
            {
              value: "active",
              label: "Semua Aktif",
              count: overview?.metrics.totalBusinesses,
            },
            {
              value: "published",
              label: "Terbit",
              count: overview?.metrics.publishedBusinesses,
            },
            { value: "draft", label: "Draft" },
            { value: "archived", label: "Diarsipkan" },
          ]}
        />
      )}

      {/* Compact Toolbar */}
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
          id="admin-umkm-search"
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="Cari nama usaha, lokasi, atau pemilik..."
        />

        <AdminFilterDropdown
          id="admin-umkm-category"
          label="Filter kategori bisnis"
          value={selectedCategory}
          onChange={(next) => {
            setSelectedCategory(next);
            setPage(1);
          }}
          options={CATEGORY_OPTIONS}
        />

        {!isVerificationMode ? (
          <AdminFilterDropdown
            id="admin-umkm-verification"
            label="Filter status verifikasi"
            value={verificationFilter}
            onChange={(next) => {
              setVerificationFilter(next as VerificationTab);
              setPage(1);
            }}
            options={VERIFICATION_DROPDOWN_OPTIONS}
          />
        ) : null}
      </AdminTableToolbar>

      {/* Standardized Data Table */}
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
            itemLabel="profil bisnis"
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
                Pemilik Usaha
              </th>
              <th scope="col" className="px-3 py-3">
                Publikasi
              </th>
              <th scope="col" className="px-3 py-3">
                Verifikasi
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
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-10 rounded-md bg-[#F1F4F0]" />
                      <div className="space-y-1.5">
                        <Skeleton className="h-3.5 w-36 bg-[#F1F4F0]" />
                        <Skeleton className="h-3 w-20 bg-[#F1F4F0]" />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-3.5 w-28 bg-[#F1F4F0]" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-3.5 w-28 bg-[#F1F4F0]" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-3.5 w-16 bg-[#F1F4F0]" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-3.5 w-24 bg-[#F1F4F0]" />
                  </td>
                  <td className="py-3.5 pl-3 pr-5 text-right">
                    <Skeleton className="ml-auto h-8 w-20 rounded-md bg-[#F1F4F0]" />
                  </td>
                </tr>
              ))
            ) : businesses.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <AdminEmptyState
                    icon={isVerificationMode ? ShieldCheck : Store}
                    title={
                      isVerificationMode && verificationFilter === "unverified"
                        ? "Tidak ada profil menunggu verifikasi"
                        : "Tidak ada profil bisnis ditemukan"
                    }
                    description={
                      hasActiveFilters
                        ? "Sesuaikan kata kunci pencarian atau filter untuk melihat profil lainnya."
                        : isVerificationMode &&
                            verificationFilter === "unverified"
                          ? "Seluruh profil yang terbit di katalog publik saat ini telah terverifikasi."
                          : "Belum ada profil usaha yang tercatat pada kategori ini."
                    }
                    action={
                      hasActiveFilters ? (
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="inline-flex h-9 items-center rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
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
                const pub = formatBusinessPublication(biz.status);
                const coverUrl = resolveBusinessCover(
                  biz.slug,
                  biz.coverImage,
                  biz.name,
                );
                const needsReview =
                  biz.status === "published" && !biz.verified;

                return (
                  <tr
                    key={biz.id}
                    className="transition-colors hover:bg-[#F7F8F5]/70"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-3">
                        <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[#E3E7E2] bg-[#F7F8F5] text-xs font-semibold text-[#123C30]">
                          {coverUrl ? (
                            <Image
                              src={coverUrl}
                              alt=""
                              fill
                              unoptimized
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            <span>{biz.name.slice(0, 1).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="max-w-[240px] truncate font-medium text-[#172720]">
                            {biz.name}
                          </p>
                          <p className="text-xs text-[#5C6B63]">
                            {biz.createdAt
                              ? `Terdaftar ${formatAdminShortDate(biz.createdAt)}`
                              : biz.foundedYear
                                ? `Berdiri ${biz.foundedYear}`
                                : "Profil UMKM"}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <p className="text-[13px] text-[#172720]">
                        {biz.category || "-"}
                      </p>
                      <p className="text-xs text-[#5C6B63]">
                        {biz.location || "Lokasi belum diisi"}
                      </p>
                    </td>

                    <td className="px-3 py-3">
                      <p className="text-[13px] font-medium text-[#172720]">
                        {biz.ownerName || "-"}
                      </p>
                      <p className="text-xs text-[#5C6B63]">
                        {biz.ownerRole || "Pemilik usaha"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-3 py-3">
                      <AdminStatusIndicator tone={pub.tone} label={pub.label} />
                    </td>

                    <td className="whitespace-nowrap px-3 py-3">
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
                    </td>

                    <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openDetailDrawer(biz.id, biz.slug)}
                          className={`inline-flex h-8 items-center rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#123C30] ${
                            isVerificationMode && needsReview
                              ? "bg-[#123C30] text-white hover:bg-[#0D2E25]"
                              : needsReview
                                ? "border border-[#123C30]/25 bg-[#EDF4EE] text-[#123C30] hover:bg-[#123C30] hover:text-white"
                                : "border border-[#E3E7E2] bg-white text-[#172720] hover:bg-[#EDF4EE]"
                          }`}
                        >
                          {isVerificationMode && needsReview
                            ? "Tinjau Profil"
                            : needsReview
                              ? "Tinjau"
                              : "Detail"}
                        </button>

                        {biz.status === "published" ? (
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
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </AdminDataTable>

      {/* Profile Detail & Verification Drawer */}
      <AdminDetailDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={
          detailLoading
            ? "Memuat profil..."
            : detailBusiness?.name || "Detail Profil Bisnis"
        }
        description={
          detailBusiness
            ? `${detailBusiness.category} · ${detailBusiness.location || "Lokasi belum diisi"}`
            : undefined
        }
        headerActions={
          detailBusiness && detailBusiness.status === "published" ? (
            <Link
              href={ROUTES.business(detailBusiness.slug)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
            >
              <span>Halaman Publik</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null
        }
        footer={
          detailBusiness ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <AdminStatusIndicator
                  tone={formatBusinessPublication(detailBusiness.status).tone}
                  label={formatBusinessPublication(detailBusiness.status).label}
                />
                {detailBusiness.verified ? (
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

              <div className="flex items-center gap-2">
                {detailBusiness.verified ? (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmTarget({
                        id: detailBusiness.id,
                        name: detailBusiness.name,
                        nextVerified: false,
                      })
                    }
                    className="inline-flex h-9 items-center rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                  >
                    Batalkan Verifikasi
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmTarget({
                        id: detailBusiness.id,
                        name: detailBusiness.name,
                        nextVerified: true,
                      })
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#123C30] px-4 text-xs font-medium text-white transition-colors hover:bg-[#0D2E25]"
                  >
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    <span>Verifikasi Profil</span>
                  </button>
                )}
              </div>
            </div>
          ) : null
        }
      >
        {detailLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-44 w-full rounded-lg bg-[#F1F4F0]" />
            <Skeleton className="h-5 w-48 bg-[#F1F4F0]" />
            <Skeleton className="h-20 w-full bg-[#F1F4F0]" />
            <Skeleton className="h-28 w-full bg-[#F1F4F0]" />
          </div>
        ) : detailError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-800">
            <p className="font-semibold">Gagal memuat detail profil</p>
            <p className="mt-1">{detailError}</p>
            {selectedBusinessTarget ? (
              <button
                type="button"
                onClick={() =>
                  void openDetailDrawer(
                    selectedBusinessTarget.id,
                    selectedBusinessTarget.slug,
                  )
                }
                className="mt-2 font-semibold underline"
              >
                Coba lagi
              </button>
            ) : null}
          </div>
        ) : detailBusiness ? (
          <div className="space-y-5 text-sm text-[#172720]">
            {(() => {
              const coverUrl = resolveBusinessCover(
                detailBusiness.slug,
                detailBusiness.coverImage,
                detailBusiness.name,
              );
              return coverUrl ? (
                <div className="relative h-44 w-full overflow-hidden rounded-lg border border-[#E3E7E2] bg-[#F7F8F5]">
                  <Image
                    src={coverUrl}
                    alt={detailBusiness.name}
                    fill
                    unoptimized
                    sizes="(min-width: 640px) 600px, 100vw"
                    className="object-cover"
                  />
                </div>
              ) : null;
            })()}

            {/* Key Summary Grid */}
            <dl className="grid grid-cols-2 gap-3 rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] p-4 text-xs sm:grid-cols-4">
              <div>
                <dt className="text-[#5C6B63]">Tahun Berdiri</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-[#172720]">
                  {detailBusiness.foundedYear || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6B63]">Pemilik</dt>
                <dd className="mt-0.5 font-medium text-[#172720]">
                  {detailBusiness.ownerName || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6B63]">Email Akun</dt>
                <dd className="mt-0.5 truncate font-medium text-[#172720]">
                  {detailBusiness.ownerEmail || "-"}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C6B63]">Terakhir Diperbarui</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-[#172720]">
                  {formatAdminShortDate(detailBusiness.updatedAt)}
                </dd>
              </div>
            </dl>

            {/* Description & Story */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                Ringkasan & Cerita Usaha
              </h3>
              <p className="text-[13px] leading-relaxed text-[#172720]">
                {detailBusiness.description || "Belum ada deskripsi singkat."}
              </p>
              {detailBusiness.story ? (
                <p className="border-l-2 border-[#E3E7E2] pl-3 text-[13px] leading-relaxed text-[#5C6B63]">
                  {detailBusiness.story}
                </p>
              ) : null}
            </div>

            {/* Partnership Needs */}
            {cleanSeeking(detailBusiness.seeking).length > 0 ? (
              <div className="space-y-2 border-t border-[#E3E7E2] pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                  Kebutuhan Kemitraan
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {cleanSeeking(detailBusiness.seeking).map((item) => (
                    <span
                      key={item}
                      className="rounded-md border border-[#E3E7E2] bg-[#F7F8F5] px-2.5 py-1 text-xs font-medium text-[#172720]"
                    >
                      {formatPartnershipLabel(item)}
                    </span>
                  ))}
                </div>
                {detailBusiness.seekingObjective ? (
                  <p className="text-xs leading-relaxed text-[#5C6B63]">
                    {detailBusiness.seekingObjective}
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* BMC */}
            <div className="space-y-2 border-t border-[#E3E7E2] pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                Business Model Canvas
              </h3>
              {cleanBmc(detailBusiness.bmc).length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {cleanBmc(detailBusiness.bmc).map((block, idx) => (
                    <div
                      key={`${block.label}-${idx}`}
                      className="rounded-md border border-[#E3E7E2] bg-white p-3"
                    >
                      <p className="text-xs font-medium text-[#172720]">
                        {block.label}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C6B63]">
                        {block.value}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#5C6B63]">
                  Belum ada isian Business Model Canvas.
                </p>
              )}
            </div>

            {/* Milestones */}
            <div className="space-y-2 border-t border-[#E3E7E2] pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                Linimasa Perkembangan ({detailBusiness.milestones.length})
              </h3>
              {detailBusiness.milestones.length > 0 ? (
                <ol className="space-y-2.5 border-l border-[#E3E7E2] pl-3.5">
                  {detailBusiness.milestones.map((m, idx) => (
                    <li key={`${m.year}-${idx}`} className="space-y-0.5">
                      <span className="text-xs font-semibold tabular-nums text-[#123C30]">
                        {m.year}
                      </span>
                      <p className="text-[13px] font-medium text-[#172720]">
                        {m.title}
                      </p>
                      {m.description ? (
                        <p className="text-xs leading-relaxed text-[#5C6B63]">
                          {m.description}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-xs text-[#5C6B63]">
                  Belum ada catatan perkembangan usaha.
                </p>
              )}
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>

      {/* Verification Confirmation Dialog */}
      <AdminConfirmDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => {
          if (!open) setConfirmTarget(null);
        }}
        title={
          confirmTarget?.nextVerified
            ? "Verifikasi profil bisnis?"
            : "Batalkan verifikasi profil?"
        }
        description={
          confirmTarget?.nextVerified
            ? `Profil "${confirmTarget.name}" akan ditandai sebagai terverifikasi di katalog publik. Status publikasi profil tidak diubah.`
            : `Tanda terverifikasi pada "${confirmTarget?.name}" akan dicabut. Status publikasi profil tidak diubah.`
        }
        confirmLabel={
          confirmTarget?.nextVerified ? "Verifikasi" : "Batalkan Verifikasi"
        }
        tone={confirmTarget?.nextVerified ? "primary" : "danger"}
        pending={verifyPending}
        onConfirm={() => void handleConfirmVerify()}
      />
    </div>
  );
}
