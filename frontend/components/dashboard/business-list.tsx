"use client";

import { useId } from "react";
import Link from "next/link";
import {
  Archive,
  ExternalLink,
  Eye,
  MapPin,
  MoreHorizontal,
  Pencil,
  Plus,
  Send,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { completionFor } from "@/lib/dashboard";
import { publishReadiness } from "@/lib/profile-management";
import { ProfileImage } from "./profile-media-step";
import styles from "./workspace.module.css";
import type { OwnedBusiness } from "@/types/business";

export function BusinessList({
  businesses,
  total,
  page,
  busy,
  error,
  onPageChange,
  onRetry,
  onCreate,
  onEdit,
  onPublish,
  onArchive,
  onPreview,
  preview = false,
}: {
  businesses: OwnedBusiness[];
  total: number;
  page: number;
  busy: boolean;
  error?: string;
  onPageChange: (page: number) => void;
  onRetry: () => void;
  onCreate: () => void;
  onEdit: (business: OwnedBusiness) => void;
  onPublish: (business: OwnedBusiness) => void;
  onArchive: (business: OwnedBusiness) => void;
  onPreview: (business: OwnedBusiness) => void;
  _emailVerified?: boolean;
  emailVerified?: boolean;
  preview?: boolean;
}) {
  const headingId = useId();
  const items = preview ? businesses.slice(0, 3) : businesses;

  return (
    <section aria-labelledby={headingId} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <h2 id={headingId} className="text-base font-semibold text-[#172720] sm:text-[17px]">
            Profil Bisnis
          </h2>
          {total > 0 ? (
            <span className="text-xs tabular-nums text-[#5C6B63]">({total})</span>
          ) : null}
        </div>
        {!preview && total > 0 ? (
          <Button
            variant="outline"
            onClick={onCreate}
            disabled={busy}
            className="h-8 rounded-lg border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>Tambah profil</span>
          </Button>
        ) : null}
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-[#E3E7E2] bg-white p-5"
        >
          <p className="text-xs text-red-700">{error}</p>
          <Button
            onClick={onRetry}
            disabled={busy}
            className="mt-3 h-8 rounded-md bg-[#123C30] px-3 text-xs font-medium text-white hover:bg-[#0D2E25]"
          >
            Coba lagi
          </Button>
        </div>
      ) : total === 0 ? (
        <div className="rounded-lg border border-[#E3E7E2] bg-white p-6">
          <div className="flex size-10 items-center justify-center rounded-lg bg-[#EDF4EE] text-[#123C30]">
            <Store aria-hidden="true" className="size-5" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-[#172720]">
            Mulai dari cerita usahamu.
          </h3>
          <p className="mt-1.5 max-w-lg text-sm leading-6 text-[#5C6B63]">
            Belum ada profil bisnis. Susun informasi usaha sebagai draft, lalu terbitkan saat sudah siap. Draft hanya terlihat olehmu.
          </p>
          <Button
            onClick={onCreate}
            disabled={busy}
            className="mt-4 h-9 rounded-md bg-[#123C30] px-4 text-xs font-medium text-white hover:bg-[#0D2E25]"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>Buat draft pertama</span>
          </Button>
        </div>
      ) : (
        <div
          aria-busy={busy}
          className="overflow-hidden rounded-lg border border-[#E3E7E2] bg-white divide-y divide-[#E3E7E2]"
        >
          {items.map((business) => {
            const completion = completionFor(business);
            const publishIssues =
              business.status === "draft" ? publishReadiness(business) : [];
            const isPublished = business.status === "published";

            return (
              <article
                key={business.id}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#F7F8F5]/70 sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <ProfileImage
                    src={business.logo}
                    alt={`Logo ${business.name}`}
                    fallbackName={business.name}
                    contain
                    className="size-10 shrink-0 rounded-lg border border-[#E3E7E2]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-[#172720]">
                        {business.name}
                      </h3>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${
                          isPublished
                            ? "border-[#D1E3D5] bg-[#EDF4EE] text-[#123C30]"
                            : "border-[#E3E7E2] bg-[#F7F8F5] text-[#5C6B63]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-1.5 rounded-full ${
                            isPublished ? "bg-[#123C30]" : "bg-[#9AA69F]"
                          }`}
                        />
                        {isPublished ? "Terbit" : "Draft"}
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-[#5C6B63]">
                      <span>{business.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3 shrink-0" aria-hidden="true" />
                        <span>{business.location}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Berdiri {business.foundedYear}</span>
                      {!preview && completion ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium tabular-nums text-[#172720]">
                            {completion.percent}% lengkap
                          </span>
                        </>
                      ) : null}
                    </div>

                    {!preview && business.description ? (
                      <p className="mt-1.5 line-clamp-1 text-xs text-[#5C6B63]">
                        {business.description}
                      </p>
                    ) : null}

                    {business.status === "draft" && publishIssues.length > 0 ? (
                      <p className="mt-1 text-[11px] text-[#5C6B63]">
                        Belum bisa terbit: {publishIssues.join(" ")}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Primary Action + Secondary Overflow Menu */}
                <div className="flex shrink-0 items-center justify-end gap-2 sm:justify-start">
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => onEdit(business)}
                    className="h-8 rounded-md bg-[#123C30] px-3 text-xs font-medium text-white hover:bg-[#0D2E25]"
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    <span>Edit Profil</span>
                  </Button>

                  <DropdownMenu>
                    <DropdownMenuTrigger
                      disabled={busy}
                      aria-label={`Aksi lainnya untuk ${business.name}`}
                      className="flex size-8 items-center justify-center rounded-md border border-[#E3E7E2] bg-white text-[#5C6B63] transition-colors hover:bg-[#EDF4EE] hover:text-[#172720] disabled:opacity-50"
                    >
                      <MoreHorizontal className="size-4" aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className={`${styles.portal} w-48 rounded-lg border border-[#E3E7E2] p-1 shadow-md`}
                    >
                      {isPublished ? (
                        <DropdownMenuItem asChild className="min-h-8 cursor-pointer rounded-md text-xs">
                          <Link href={`/business/${encodeURIComponent(business.slug)}`}>
                            <ExternalLink className="size-3.5" aria-hidden="true" />
                            <span>Lihat profil publik</span>
                          </Link>
                        </DropdownMenuItem>
                      ) : null}

                      <DropdownMenuItem
                        className="min-h-8 cursor-pointer rounded-md text-xs"
                        onSelect={() => onPreview(business)}
                      >
                        <Eye className="size-3.5" aria-hidden="true" />
                        <span>Preview profil</span>
                      </DropdownMenuItem>

                      {business.status === "draft" ? (
                        <DropdownMenuItem
                          disabled={busy || publishIssues.length > 0}
                          className="min-h-8 cursor-pointer rounded-md text-xs font-medium text-[#123C30]"
                          onSelect={() => onPublish(business)}
                        >
                          <Send className="size-3.5" aria-hidden="true" />
                          <span>Terbitkan profil</span>
                        </DropdownMenuItem>
                      ) : null}

                      <DropdownMenuSeparator className="bg-[#E3E7E2]" />

                      <DropdownMenuItem
                        disabled={busy}
                        className="min-h-8 cursor-pointer rounded-md text-xs text-red-700"
                        onSelect={() => onArchive(business)}
                      >
                        <Archive className="size-3.5" aria-hidden="true" />
                        <span>Arsipkan</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!preview && !error && total > 50 ? (
        <nav
          aria-label="Halaman profil bisnis"
          className="flex flex-wrap items-center justify-between gap-3 pt-1"
        >
          <p className="text-xs text-[#5C6B63]">
            Halaman {page} dari {Math.ceil(total / 50)} · {total} profil
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="h-8 rounded-md border-[#E3E7E2] bg-white px-3 text-xs text-[#172720]"
              disabled={busy || page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              Sebelumnya
            </Button>
            <Button
              variant="outline"
              className="h-8 rounded-md border-[#E3E7E2] bg-white px-3 text-xs text-[#172720]"
              disabled={busy || page * 50 >= total}
              onClick={() => onPageChange(page + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </nav>
      ) : null}
    </section>
  );
}
