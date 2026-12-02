"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  ArrowUpRight,
  BookOpen,
  ExternalLink,
  X,
} from "lucide-react";
import { BUSINESS_CATEGORIES } from "@/types/business";
import {
  fetchAdminBusinessDetail,
  fetchAdminBusinesses,
  type AdminBusinessDetail,
  type AdminBusinessItem,
  type AdminOverview,
} from "@/lib/api";
import { ROUTES } from "@/lib/constants";
import { cleanMilestones } from "@/lib/profile-presentation";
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
  formatAdminCount,
} from "@/components/admin";

interface BusinessStoriesViewProps {
  overview?: AdminOverview;
}

type StoryFilterTab = "all" | "with_story" | "with_milestones";

const PAGE_LIMIT = 10;

const CATEGORY_OPTIONS = [
  { value: "Semua", label: "Semua kategori" },
  ...BUSINESS_CATEGORIES.map((cat) => ({ value: cat, label: cat })),
];

export default function BusinessStoriesView({
  overview,
}: BusinessStoriesViewProps = {}) {
  void overview;

  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [storyFilter, setStoryFilter] = useState<StoryFilterTab>("all");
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
  const [sortAsc, setSortAsc] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const loadBusinesses = useCallback(async () => {
    requestIdRef.current += 1;
    const currentId = requestIdRef.current;
    setLoading(true);
    setError(null);

    const res = await fetchAdminBusinesses({
      q: debouncedSearch.trim() || undefined,
      category: selectedCategory !== "Semua" ? selectedCategory : undefined,
      status: "published",
      storyFilter,
      page,
      limit: PAGE_LIMIT,
    });

    if (currentId !== requestIdRef.current) return;

    if (!res.ok || !res.data) {
      setError(res.error || "Gagal memuat daftar cerita usaha.");
      setBusinesses([]);
      setTotalCount(0);
      setLoading(false);
      return;
    }

    setBusinesses(res.data.items);
    setTotalCount(res.data.total);
    setLoading(false);
  }, [debouncedSearch, selectedCategory, storyFilter, page]);

  useEffect(() => {
    void loadBusinesses();
  }, [loadBusinesses]);

  const openDetailDrawer = async (item: AdminBusinessItem) => {
    setDrawerOpen(true);
    setDetailLoading(true);
    setDetailBusiness(null);
    setSortAsc(true);

    const res = await fetchAdminBusinessDetail(item.id, item.slug);
    if (res.ok && res.data) {
      setDetailBusiness(res.data);
    }
    setDetailLoading(false);
  };

  const sortedMilestones = useMemo(() => {
    const cleaned = cleanMilestones(detailBusiness?.milestones);
    return [...cleaned].sort((a, b) =>
      sortAsc ? (a.year || 0) - (b.year || 0) : (b.year || 0) - (a.year || 0),
    );
  }, [detailBusiness, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_LIMIT));
  const hasActiveFilters = Boolean(
    searchTerm.trim() || selectedCategory !== "Semua" || storyFilter !== "all",
  );

  const handleResetFilters = () => {
    setSearchTerm("");
    setDebouncedSearch("");
    setSelectedCategory("Semua");
    setStoryFilter("all");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Cerita Usaha"
        description="Tinjau narasi perjalanan usaha dan linimasa perkembangan yang dibagikan pemilik UMKM pada profil terbit."
        meta={
          !loading ? (
            <span className="tabular-nums">
              {formatAdminCount(totalCount)} profil terbit
            </span>
          ) : null
        }
      />

      <AdminTabs<StoryFilterTab>
        ariaLabel="Filter kelengkapan cerita usaha"
        value={storyFilter}
        onChange={(next) => {
          setStoryFilter(next);
          setPage(1);
        }}
        tabs={[
          { value: "all", label: "Semua Profil" },
          { value: "with_story", label: "Memiliki Cerita" },
          { value: "with_milestones", label: "Memiliki Linimasa" },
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
          id="admin-stories-search"
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="Cari nama usaha, kota, atau pemilik..."
        />

        <AdminFilterDropdown
          id="admin-stories-category"
          label="Filter kategori bisnis"
          value={selectedCategory}
          onChange={(next) => {
            setSelectedCategory(next);
            setPage(1);
          }}
          options={CATEGORY_OPTIONS}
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
            itemLabel="cerita usaha"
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
                Kategori
              </th>
              <th scope="col" className="px-3 py-3">
                Pratinjau Cerita
              </th>
              <th scope="col" className="px-3 py-3">
                Linimasa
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
                    <Skeleton className="h-4 w-36 bg-[#F1F4F0]" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-20 bg-[#F1F4F0]" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-64 bg-[#F1F4F0]" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-20 bg-[#F1F4F0]" />
                  </td>
                  <td className="px-3 py-3.5">
                    <Skeleton className="h-4 w-24 bg-[#F1F4F0]" />
                  </td>
                  <td className="py-3.5 pl-3 pr-5 text-right">
                    <Skeleton className="ml-auto h-8 w-16 rounded-md bg-[#F1F4F0]" />
                  </td>
                </tr>
              ))
            ) : businesses.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <AdminEmptyState
                    icon={BookOpen}
                    title="Tidak ada cerita usaha ditemukan"
                    description={
                      hasActiveFilters
                        ? "Sesuaikan pencarian atau filter untuk melihat profil UMKM lainnya."
                        : "Belum ada cerita usaha yang dipublikasikan."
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
                const storyPreview = biz.story?.trim() || biz.description?.trim();
                return (
                  <tr
                    key={biz.id}
                    className="transition-colors hover:bg-[#F7F8F5]/70"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <p className="max-w-[200px] truncate font-medium text-[#172720]">
                        {biz.name}
                      </p>
                      <p className="text-xs text-[#5C6B63]">
                        {biz.ownerName || "-"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-[#172720]">
                      {biz.category || "-"}
                    </td>

                    <td className="max-w-[320px] px-3 py-3">
                      <p className="line-clamp-2 text-xs leading-relaxed text-[#5C6B63]">
                        {storyPreview || "Belum ada narasi cerita usaha."}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-xs tabular-nums text-[#172720]">
                      {biz.milestoneCount > 0
                        ? `${formatAdminCount(biz.milestoneCount)} tonggak`
                        : "Belum ada"}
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
                          onClick={() => void openDetailDrawer(biz)}
                          className="inline-flex h-8 items-center rounded-md border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                        >
                          Tinjau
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
            ? "Memuat cerita usaha..."
            : detailBusiness?.name || "Detail Cerita Usaha"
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
            <Skeleton className="h-24 w-full bg-[#F1F4F0]" />
            <Skeleton className="h-32 w-full bg-[#F1F4F0]" />
          </div>
        ) : detailBusiness ? (
          <div className="space-y-5 text-sm">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                Narasi Perjalanan Usaha
              </h3>
              {detailBusiness.story?.trim() ? (
                <p className="whitespace-pre-line text-[13px] leading-relaxed text-[#172720]">
                  {detailBusiness.story}
                </p>
              ) : (
                <p className="text-xs text-[#5C6B63]">
                  Pemilik usaha belum menuliskan cerita perjalanan usaha.
                </p>
              )}
            </div>

            <div className="space-y-3 border-t border-[#E3E7E2] pt-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                  Linimasa Perkembangan ({sortedMilestones.length})
                </h3>
                {sortedMilestones.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setSortAsc((prev) => !prev)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#5C6B63] transition-colors hover:bg-[#EDF4EE] hover:text-[#172720]"
                  >
                    <ArrowUpDown className="size-3" aria-hidden="true" />
                    <span>{sortAsc ? "Terlama dulu" : "Terbaru dulu"}</span>
                  </button>
                ) : null}
              </div>

              {sortedMilestones.length > 0 ? (
                <ol className="space-y-3 border-l border-[#E3E7E2] pl-4">
                  {sortedMilestones.map((m, idx) => (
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
                  Belum ada catatan tonggak perkembangan pada profil ini.
                </p>
              )}
            </div>

            <div className="rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] p-3.5 text-xs text-[#5C6B63]">
              Narasi cerita usaha dikelola langsung oleh pemilik UMKM melalui dashboard masing-masing.
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
