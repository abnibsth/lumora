"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Info, Minus, Users, X } from "lucide-react";
import type { User } from "@/types/user";
import {
  fetchAdminUsers,
  type AdminOverview,
  type AdminUserItem,
} from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AdminDataTable,
  AdminDetailDrawer,
  AdminEmptyState,
  AdminFilterDropdown,
  AdminMetricCard,
  AdminPageHeader,
  AdminPagination,
  AdminSearchInput,
  AdminStatusIndicator,
  AdminTableToolbar,
  AdminTabs,
  formatAdminCount,
  formatAdminShortDate,
  formatUserRoleLabel,
} from "@/components/admin";

interface UserManagementViewProps {
  user: User;
  overview?: AdminOverview;
}

type SectionTab = "directory" | "roles";

const PAGE_LIMIT = 10;

const ROLE_FILTER_OPTIONS = [
  { value: "all", label: "Semua peran" },
  { value: "umkm", label: "Pelaku UMKM" },
  { value: "mitra", label: "Mitra" },
  { value: "admin", label: "Administrator" },
];

const EMAIL_FILTER_OPTIONS = [
  { value: "all", label: "Semua status email" },
  { value: "verified", label: "Email terverifikasi" },
  { value: "unverified", label: "Belum terverifikasi" },
];

const ROLE_MATRIX: Array<{
  capability: string;
  admin: boolean;
  umkm: boolean;
  mitra: boolean;
}> = [
  {
    capability: "Akses workspace administrasi dan CMS",
    admin: true,
    umkm: false,
    mitra: false,
  },
  {
    capability: "Verifikasi profil UMKM yang terbit",
    admin: true,
    umkm: false,
    mitra: false,
  },
  {
    capability: "Membuat dan mengelola profil usaha UMKM",
    admin: false,
    umkm: true,
    mitra: false,
  },
  {
    capability: "Menggunakan bantuan penyusunan draf profil AI",
    admin: false,
    umkm: true,
    mitra: false,
  },
  {
    capability: "Mengelola profil mitra & preferensi kemitraan",
    admin: false,
    umkm: false,
    mitra: true,
  },
  {
    capability: "Mengirim pesan langsung dan pengajuan kolaborasi",
    admin: false,
    umkm: true,
    mitra: true,
  },
  {
    capability: "Menyimpan profil bisnis ke daftar tersimpan",
    admin: true,
    umkm: true,
    mitra: true,
  },
];

export default function UserManagementView({
  user,
  overview,
}: UserManagementViewProps) {
  const [sectionTab, setSectionTab] = useState<SectionTab>("directory");
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "umkm" | "mitra" | "admin">("all");
  const [verifiedFilter, setVerifiedFilter] = useState<"all" | "verified" | "unverified">("all");
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [directoryUnavailable, setDirectoryUnavailable] = useState(false);
  const requestIdRef = useRef(0);

  const [selectedUser, setSelectedUser] = useState<AdminUserItem | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const loadUsers = useCallback(async () => {
    requestIdRef.current += 1;
    const currentId = requestIdRef.current;
    setLoading(true);
    setError(null);
    setDirectoryUnavailable(false);

    const res = await fetchAdminUsers({
      q: debouncedSearch.trim() || undefined,
      role: roleFilter,
      verified: verifiedFilter,
      page,
      limit: PAGE_LIMIT,
    });

    if (currentId !== requestIdRef.current) return;

    if (!res.ok || !res.data) {
      if (res.code === "backend_rebuild_required") {
        setDirectoryUnavailable(true);
        const fallbackAdmin: AdminUserItem = {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          emailVerified: Boolean(user.emailVerified),
          businessCount: 0,
          hasPartnerProfile: false,
          createdAt: user.createdAt ?? "",
        };
        setUsers([fallbackAdmin]);
        setTotalCount(1);
        setLoading(false);
        return;
      }
      setError(res.error || "Gagal memuat direktori pengguna.");
      setUsers([]);
      setTotalCount(0);
      setLoading(false);
      return;
    }

    setUsers(res.data.items);
    setTotalCount(res.data.total);
    setLoading(false);
  }, [debouncedSearch, roleFilter, verifiedFilter, page, user]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_LIMIT));
  const hasActiveFilters = Boolean(
    searchTerm.trim() || roleFilter !== "all" || verifiedFilter !== "all",
  );

  const handleResetFilters = () => {
    setSearchTerm("");
    setDebouncedSearch("");
    setRoleFilter("all");
    setVerifiedFilter("all");
    setPage(1);
  };

  const headerCount = directoryUnavailable
    ? overview?.metrics.totalUsers
    : totalCount;

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Pengguna & Role"
        description="Kelola direktori akun terdaftar dan tinjau pembagian hak akses peran di platform LUMORA."
        meta={
          sectionTab === "directory" && !loading && typeof headerCount === "number" ? (
            <span className="tabular-nums">
              {formatAdminCount(headerCount)} akun terdaftar
            </span>
          ) : null
        }
      />

      <AdminTabs<SectionTab>
        ariaLabel="Bagian manajemen pengguna"
        value={sectionTab}
        onChange={setSectionTab}
        tabs={[
          { value: "directory", label: "Direktori Pengguna" },
          { value: "roles", label: "Hak Akses Peran" },
        ]}
      />

      {sectionTab === "directory" ? (
        <div className="space-y-4">
          {directoryUnavailable ? (
            <>
              {overview?.metrics ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <AdminMetricCard
                    label="Total Pengguna"
                    value={formatAdminCount(overview.metrics.totalUsers)}
                    meta="Akun UMKM dan Mitra terdaftar"
                  />
                  <AdminMetricCard
                    label="Pelaku UMKM"
                    value={formatAdminCount(overview.metrics.totalUmkmUsers)}
                    meta="Akun pengelola profil usaha"
                  />
                  <AdminMetricCard
                    label="Mitra"
                    value={formatAdminCount(overview.metrics.totalMitraUsers)}
                    meta="Akun mitra kolaborasi"
                  />
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E3E7E2] bg-white px-4 py-3 text-xs text-[#5C6B63]">
                <span className="inline-flex items-start gap-2">
                  <Info
                    className="mt-0.5 size-4 shrink-0 text-[#123C30]"
                    aria-hidden="true"
                  />
                  <span>
                    Daftar lengkap seluruh akun akan tampil otomatis setelah layanan backend diperbarui (rebuild container <code className="font-mono text-[#172720]">api</code>).
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => void loadUsers()}
                  className="inline-flex h-8 shrink-0 items-center rounded-md border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
                >
                  Muat ulang
                </button>
              </div>
            </>
          ) : (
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
                id="admin-users-search"
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Cari nama lengkap atau alamat email..."
              />

              <AdminFilterDropdown
                id="admin-users-role"
                label="Filter peran pengguna"
                value={roleFilter}
                onChange={(next) => {
                  setRoleFilter(next as "all" | "umkm" | "mitra" | "admin");
                  setPage(1);
                }}
                options={ROLE_FILTER_OPTIONS}
              />

              <AdminFilterDropdown
                id="admin-users-verified"
                label="Filter verifikasi email"
                value={verifiedFilter}
                onChange={(next) => {
                  setVerifiedFilter(next as "all" | "verified" | "unverified");
                  setPage(1);
                }}
                options={EMAIL_FILTER_OPTIONS}
              />
            </AdminTableToolbar>
          )}

          <AdminDataTable
            error={error}
            onRetry={() => void loadUsers()}
            footer={
              <AdminPagination
                page={page}
                totalPages={totalPages}
                totalItems={totalCount}
                pageSize={PAGE_LIMIT}
                currentCount={users.length}
                itemLabel="pengguna"
                loading={loading}
                onPageChange={setPage}
              />
            }
          >
            <table className="w-full min-w-[700px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E3E7E2] bg-[#F7F8F5]/70 text-[11px] font-medium uppercase tracking-wider text-[#5C6B63]">
                  <th scope="col" className="py-3 pl-5 pr-3">
                    Nama Lengkap
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Email
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Role
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Verifikasi Email
                  </th>
                  <th scope="col" className="px-3 py-3">
                    Tanggal Daftar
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
                        <Skeleton className="h-4 w-44 bg-[#F1F4F0]" />
                      </td>
                      <td className="px-3 py-3.5">
                        <Skeleton className="h-4 w-20 bg-[#F1F4F0]" />
                      </td>
                      <td className="px-3 py-3.5">
                        <Skeleton className="h-4 w-24 bg-[#F1F4F0]" />
                      </td>
                      <td className="px-3 py-3.5">
                        <Skeleton className="h-4 w-24 bg-[#F1F4F0]" />
                      </td>
                      <td className="py-3.5 pl-3 pr-5 text-right">
                        <Skeleton className="ml-auto h-8 w-16 rounded-md bg-[#F1F4F0]" />
                      </td>
                    </tr>
                  ))
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <AdminEmptyState
                        icon={Users}
                        title="Tidak ada pengguna ditemukan"
                        description={
                          hasActiveFilters
                            ? "Sesuaikan kata kunci pencarian atau filter peran untuk melihat akun lainnya."
                            : "Belum ada akun pengguna yang tercatat."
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
                  users.map((item) => {
                    const isCurrentUser = item.id === user.id;

                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-[#F7F8F5]/70"
                      >
                        <td className="py-3.5 pl-5 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="max-w-[220px] truncate font-medium text-[#172720]">
                              {item.name}
                            </span>
                            {isCurrentUser ? (
                              <span className="rounded bg-[#EDF4EE] px-1.5 py-0.5 text-[11px] font-medium text-[#123C30]">
                                Anda
                              </span>
                            ) : null}
                          </div>
                        </td>

                        <td className="px-3 py-3.5 text-[#5C6B63]">
                          {item.email}
                        </td>

                        <td className="whitespace-nowrap px-3 py-3.5">
                          <span className="inline-flex items-center rounded-md border border-[#E3E7E2] bg-[#F7F8F5] px-2 py-0.5 text-xs font-medium text-[#172720]">
                            {formatUserRoleLabel(item.role)}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-3 py-3.5">
                          {item.emailVerified ? (
                            <AdminStatusIndicator
                              tone="success"
                              label="Terverifikasi"
                              verifiedIcon
                            />
                          ) : (
                            <AdminStatusIndicator
                              tone="warning"
                              label="Belum terverifikasi"
                            />
                          )}
                        </td>

                        <td className="whitespace-nowrap px-3 py-3.5 text-xs tabular-nums text-[#5C6B63]">
                          {formatAdminShortDate(item.createdAt)}
                        </td>

                        <td className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedUser(item)}
                            className="inline-flex h-8 items-center rounded-md border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </AdminDataTable>
        </div>
      ) : (
        <section className="overflow-hidden rounded-lg border border-[#E3E7E2] bg-white">
          <div className="border-b border-[#E3E7E2] px-5 py-4">
            <h2 className="text-base font-semibold tracking-tight text-[#172720]">
              Matriks Hak Akses Peran
            </h2>
            <p className="mt-0.5 text-xs text-[#5C6B63]">
              Ringkasan kewenangan yang berlaku untuk setiap peran akun pada platform LUMORA.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E3E7E2] bg-[#F7F8F5]/70 text-[11px] font-medium uppercase tracking-wider text-[#5C6B63]">
                  <th scope="col" className="py-3 pl-5 pr-3">
                    Kewenangan
                  </th>
                  <th scope="col" className="w-32 px-3 py-3 text-center">
                    Administrator
                  </th>
                  <th scope="col" className="w-32 px-3 py-3 text-center">
                    Pelaku UMKM
                  </th>
                  <th scope="col" className="w-32 py-3 pl-3 pr-5 text-center">
                    Mitra
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E7E2]">
                {ROLE_MATRIX.map((row) => (
                  <tr key={row.capability}>
                    <td className="py-3 pl-5 pr-3 text-[#172720]">
                      {row.capability}
                    </td>
                    {[row.admin, row.umkm, row.mitra].map((allowed, i) => (
                      <td
                        key={i}
                        className={`px-3 py-3 text-center ${i === 2 ? "pr-5" : ""}`}
                      >
                        {allowed ? (
                          <span
                            aria-label="Diizinkan"
                            className="inline-flex size-5 items-center justify-center rounded-full bg-[#EDF4EE] text-[#123C30]"
                          >
                            <Check className="size-3.5" aria-hidden="true" />
                          </span>
                        ) : (
                          <span
                            aria-label="Tidak diizinkan"
                            className="inline-flex size-5 items-center justify-center text-[#94A3B8]"
                          >
                            <Minus className="size-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-[#E3E7E2] bg-[#F7F8F5] px-5 py-3 text-xs text-[#5C6B63]">
            Perubahan peran akun tidak tersedia melalui panel ini untuk mencegah perubahan hak akses tanpa audit.
          </div>
        </section>
      )}

      {/* User Detail Drawer */}
      <AdminDetailDrawer
        open={Boolean(selectedUser)}
        onOpenChange={(open) => {
          if (!open) setSelectedUser(null);
        }}
        title={selectedUser?.name || "Detail Pengguna"}
        description={selectedUser?.email}
      >
        {selectedUser ? (
          <div className="space-y-5 text-sm">
            <dl className="divide-y divide-[#E3E7E2] rounded-lg border border-[#E3E7E2] bg-white">
              <div className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                <dt className="text-[#5C6B63]">Peran Akun</dt>
                <dd className="font-medium text-[#172720]">
                  {formatUserRoleLabel(selectedUser.role)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                <dt className="text-[#5C6B63]">Verifikasi Email</dt>
                <dd>
                  {selectedUser.emailVerified ? (
                    <AdminStatusIndicator
                      tone="success"
                      label="Terverifikasi"
                      verifiedIcon
                    />
                  ) : (
                    <AdminStatusIndicator
                      tone="warning"
                      label="Belum terverifikasi"
                    />
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                <dt className="text-[#5C6B63]">Tanggal Registrasi</dt>
                <dd className="font-medium tabular-nums text-[#172720]">
                  {formatAdminShortDate(selectedUser.createdAt)}
                </dd>
              </div>
              {selectedUser.role === "umkm" ? (
                <div className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                  <dt className="text-[#5C6B63]">Profil Usaha Aktif</dt>
                  <dd className="font-medium tabular-nums text-[#172720]">
                    {formatAdminCount(selectedUser.businessCount)} profil
                  </dd>
                </div>
              ) : null}
              {selectedUser.role === "mitra" ? (
                <div className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                  <dt className="text-[#5C6B63]">Profil Organisasi Mitra</dt>
                  <dd className="font-medium text-[#172720]">
                    {selectedUser.hasPartnerProfile
                      ? "Sudah dilengkapi"
                      : "Belum dilengkapi"}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
