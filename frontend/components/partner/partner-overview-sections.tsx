"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Handshake,
  MapPin,
  MessageSquare,
  Play,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { businessAge, resolveBusinessCover } from "@/lib/business";
import { ROUTES } from "@/lib/constants";
import type { Business } from "@/types/business";
import type {
  CollaborationRequest,
  CollaborationStatus,
} from "@/types/collaboration";
import type {
  BusinessMatch,
  PartnerDashboardView,
} from "@/types/partner";

function extractInitials(name?: string): string {
  const cleaned = (name || "").trim();
  if (!cleaned) return "UM";
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function BusinessThumb({
  name,
  logo,
  cover,
  className = "size-10",
}: {
  name: string;
  logo?: string;
  cover?: string;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasLogo = Boolean(logo?.trim());
  const src = (hasLogo ? logo?.trim() : cover?.trim()) || "";
  const initials = extractInitials(name);

  if (src && failedSrc !== src) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden rounded-lg border border-[#E3E7E2] bg-[#EDF4EE] ${className}`}
      >
        <Image
          src={src}
          alt={hasLogo ? `Logo ${name}` : `Foto ${name}`}
          fill
          unoptimized
          sizes="48px"
          className={hasLogo ? "object-contain p-1" : "object-cover"}
          onError={() => setFailedSrc(src)}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-lg border border-[#E3E7E2] bg-[#EDF4EE] text-xs font-semibold tracking-tight text-[#123C30] ${className}`}
    >
      {initials}
    </div>
  );
}

function formatShortDateID(iso?: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function CollaborationStatusPill({ status }: { status: CollaborationStatus }) {
  switch (status) {
    case "pending":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
          <Clock className="size-3 shrink-0" aria-hidden="true" />
          <span>Menunggu Respons</span>
        </span>
      );
    case "in_progress":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#D1E3D5] bg-[#EDF4EE] px-2 py-0.5 text-[11px] font-medium text-[#123C30]">
          <Play className="size-3 shrink-0" aria-hidden="true" />
          <span>Berlangsung</span>
        </span>
      );
    case "accepted":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
          <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />
          <span>Disetujui</span>
        </span>
      );
    case "completed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#E3E7E2] bg-[#F7F8F5] px-2 py-0.5 text-[11px] font-medium text-[#172720]">
          <Check className="size-3 shrink-0" aria-hidden="true" />
          <span>Selesai</span>
        </span>
      );
    case "rejected":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
          <XCircle className="size-3 shrink-0" aria-hidden="true" />
          <span>Ditolak</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#E3E7E2] bg-[#F7F8F5] px-2 py-0.5 text-[11px] font-medium text-[#5C6B63]">
          <XCircle className="size-3 shrink-0" aria-hidden="true" />
          <span>Dibatalkan</span>
        </span>
      );
  }
}

export function PartnerMatchingSection({
  hasPreferences,
  items,
  loading,
  error,
  savedSlugs,
  pendingSlug,
  onNavigate,
  onToggleBookmark,
  onRequestCollab,
  onRetry,
}: {
  hasPreferences: boolean;
  items: BusinessMatch[];
  loading: boolean;
  error?: string | null;
  savedSlugs: Set<string>;
  pendingSlug: string | null;
  onNavigate: (view: PartnerDashboardView) => void;
  onToggleBookmark: (slug: string) => Promise<void>;
  onRequestCollab: (biz: Business) => void;
  onRetry?: () => void;
}) {
  return (
    <section aria-labelledby="partner-matching-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="partner-matching-heading"
            className="text-base font-semibold text-[#172720] sm:text-[17px]"
          >
            Rekomendasi UMKM
          </h2>
          <p className="mt-0.5 text-[13px] text-[#5C6B63]">
            Disusun berdasarkan sektor usaha, lokasi, dan jenis kerja sama yang Anda cari.
          </p>
        </div>

        {hasPreferences ? (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("preferences")}
              className="text-xs font-medium text-[#5C6B63] transition-colors hover:text-[#123C30]"
            >
              Ubah Preferensi
            </button>
            <button
              type="button"
              onClick={() => onNavigate("explore")}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#123C30] transition-colors hover:underline"
            >
              <span>Jelajahi Semua</span>
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </div>

      {!hasPreferences ? (
        <div className="flex flex-col gap-4 rounded-lg border border-[#E3E7E2] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 max-w-2xl">
            <h3 className="text-sm font-semibold text-[#172720]">
              Preferensi kemitraan belum diatur
            </h3>
            <p className="mt-1 text-[13px] leading-relaxed text-[#5C6B63]">
              Tentukan sektor bisnis, wilayah fokus, dan jenis kolaborasi yang Anda cari agar
              LUMORA dapat menampilkan rekomendasi UMKM yang sesuai dengan kebutuhan organisasi Anda.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => onNavigate("preferences")}
            className="h-9 shrink-0 rounded-lg bg-[#123C30] px-4 text-[13px] font-medium text-white hover:bg-[#0D2E25]"
          >
            <SlidersHorizontal className="size-3.5" aria-hidden="true" />
            <span>Atur Preferensi</span>
          </Button>
        </div>
      ) : loading ? (
        <div
          aria-busy="true"
          aria-label="Memuat rekomendasi UMKM"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="space-y-3 rounded-lg border border-[#E3E7E2] bg-white p-4"
            >
              <div className="flex items-center gap-3">
                <div className="size-10 animate-pulse rounded-lg bg-[#F1F4F0]" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-[#F1F4F0]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-[#F1F4F0]" />
                </div>
              </div>
              <div className="h-9 w-full animate-pulse rounded bg-[#F1F4F0]" />
              <div className="h-14 w-full animate-pulse rounded bg-[#F1F4F0]" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-[#E3E7E2] bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h3 className="text-sm font-semibold text-[#172720]">
              Rekomendasi belum dapat dimuat
            </h3>
            <p className="mt-0.5 text-[13px] text-[#5C6B63]">{error}</p>
          </div>
          {onRetry ? (
            <Button
              type="button"
              variant="outline"
              onClick={onRetry}
              className="h-8 shrink-0 rounded-lg border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
            >
              <RefreshCw className="size-3.5" aria-hidden="true" />
              <span>Coba lagi</span>
            </Button>
          ) : null}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col gap-4 rounded-lg border border-[#E3E7E2] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 max-w-2xl">
            <h3 className="text-sm font-semibold text-[#172720]">
              Belum ada UMKM yang sesuai kriteria saat ini
            </h3>
            <p className="mt-1 text-[13px] text-[#5C6B63]">
              Coba perluas wilayah pencarian atau longgarkan filter sektor pada preferensi kemitraan Anda.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => onNavigate("preferences")}
            className="h-9 shrink-0 rounded-lg border-[#E3E7E2] bg-white px-3.5 text-[13px] font-medium text-[#172720] hover:bg-[#EDF4EE]"
          >
            <span>Sesuaikan Preferensi</span>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((match) => {
            const biz = match.business;
            const cover = resolveBusinessCover(biz.slug, biz.coverImage, biz.name);
            const isSaved = savedSlugs.has(biz.slug);
            const isPending = pendingSlug === biz.slug;

            return (
              <article
                key={biz.id}
                className="flex flex-col justify-between rounded-lg border border-[#E3E7E2] bg-white p-4 transition-colors hover:border-[#C8D0C7]"
              >
                <div>
                  <div className="flex items-start gap-3">
                    <BusinessThumb
                      name={biz.name}
                      logo={biz.logo}
                      cover={cover}
                      className="size-10"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate text-sm font-semibold text-[#172720]">
                          {biz.name}
                        </h3>
                        <span className="shrink-0 rounded-full border border-[#D1E3D5] bg-[#EDF4EE] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#123C30]">
                          {match.matchScore}% cocok
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5C6B63]">
                        <span>{biz.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="size-3 shrink-0" aria-hidden="true" />
                          <span>{biz.location}</span>
                        </span>
                        {biz.verified ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 font-medium text-[#123C30]">
                              <ShieldCheck className="size-3 shrink-0" aria-hidden="true" />
                              <span>Terverifikasi</span>
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-[#5C6B63]">
                    {biz.description}
                  </p>

                  {match.reasons && match.reasons.length > 0 ? (
                    <ul className="mt-3 space-y-1 rounded-md border border-[#E3E7E2]/75 bg-[#F7F8F5] px-3 py-2">
                      {match.reasons.slice(0, 2).map((reason, idx) => (
                        <li
                          key={`${biz.id}-reason-${idx}`}
                          className="flex items-start gap-1.5 text-xs leading-snug text-[#172720]"
                        >
                          <Check
                            className="mt-0.5 size-3 shrink-0 text-[#123C30]"
                            aria-hidden="true"
                          />
                          <span className="line-clamp-2">
                            <span className="font-medium">{reason.label}:</span>{" "}
                            <span className="text-[#5C6B63]">{reason.detail}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E3E7E2] pt-3">
                  <button
                    type="button"
                    onClick={() => onRequestCollab(biz)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#123C30] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-[#123C30]"
                  >
                    <Handshake className="size-3.5" aria-hidden="true" />
                    <span>Ajukan Kolaborasi</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <Link
                      href={ROUTES.business(biz.slug)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                    >
                      <span>Lihat Profil</span>
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => void onToggleBookmark(biz.slug)}
                      aria-label={
                        isSaved
                          ? `Hapus ${biz.name} dari tersimpan`
                          : `Simpan ${biz.name}`
                      }
                      aria-pressed={isSaved}
                      className="flex size-7 items-center justify-center rounded-md border border-[#E3E7E2] bg-white text-[#123C30] transition-colors hover:bg-[#EDF4EE] disabled:opacity-50"
                    >
                      {isSaved ? (
                        <BookmarkCheck className="size-3.5 fill-[#123C30]" aria-hidden="true" />
                      ) : (
                        <Bookmark className="size-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function PartnerCollaborationOverview({
  currentUserId,
  items,
  loading,
  error,
  onRetry,
  onNavigate,
  onOpenConversation,
}: {
  currentUserId: string;
  items: CollaborationRequest[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onNavigate: (view: PartnerDashboardView) => void;
  onOpenConversation: (conversationId?: string) => void;
}) {
  return (
    <section aria-labelledby="partner-collab-heading" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="partner-collab-heading"
          className="text-base font-semibold text-[#172720] sm:text-[17px]"
        >
          Ringkasan Kolaborasi
        </h2>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate("requests")}
            className="text-xs font-medium text-[#123C30] transition-colors hover:underline"
          >
            Permintaan
          </button>
          <button
            type="button"
            onClick={() => onNavigate("history")}
            className="text-xs font-medium text-[#5C6B63] transition-colors hover:text-[#123C30]"
          >
            Riwayat
          </button>
        </div>
      </div>

      {loading ? (
        <div
          aria-busy="true"
          aria-label="Memuat ringkasan kolaborasi"
          className="divide-y divide-[#E3E7E2] overflow-hidden rounded-lg border border-[#E3E7E2] bg-white"
        >
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="space-y-2 px-4 py-3.5">
              <div className="h-4 w-2/3 animate-pulse rounded bg-[#F1F4F0]" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-[#F1F4F0]" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-[#E3E7E2] bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-[13px] text-rose-700">{error}</p>
          <Button
            type="button"
            variant="outline"
            onClick={onRetry}
            className="h-8 shrink-0 rounded-lg border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720]"
          >
            Coba lagi
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-lg border border-[#E3E7E2] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#172720]">
            Belum ada pengajuan kolaborasi
          </h3>
          <p className="mt-1 text-[13px] text-[#5C6B63]">
            Pengajuan kemitraan yang menunggu respons maupun sedang berlangsung akan muncul di sini.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("explore")}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#123C30] hover:underline"
          >
            <Compass className="size-3.5" aria-hidden="true" />
            <span>Jelajahi UMKM</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E3E7E2] overflow-hidden rounded-lg border border-[#E3E7E2] bg-white">
          {items.map((req) => {
            const isOutgoing = req.senderUserId === currentUserId;
            const counterpartName =
              req.businessName ||
              (isOutgoing ? req.receiverName : req.senderName) ||
              "UMKM";
            const canMessage =
              Boolean(req.conversationId) &&
              (req.status === "accepted" || req.status === "in_progress");

            return (
              <article
                key={req.id}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#F7F8F5]/70 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-[#172720]">
                      {counterpartName}
                    </h3>
                    <CollaborationStatusPill status={req.status} />
                  </div>
                  <p className="mt-0.5 truncate text-[13px] text-[#5C6B63]">
                    {req.title}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C6B63]">
                    <span>{isOutgoing ? "Terkirim" : "Masuk"}</span>
                    {req.collaborationTypeLabel ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{req.collaborationTypeLabel}</span>
                      </>
                    ) : null}
                    {req.updatedAt ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatShortDateID(req.updatedAt)}</span>
                      </>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {canMessage ? (
                    <button
                      type="button"
                      onClick={() => onOpenConversation(req.conversationId)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#123C30] transition-colors hover:bg-[#EDF4EE]"
                    >
                      <MessageSquare className="size-3.5" aria-hidden="true" />
                      <span>Pesan</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate(req.status === "pending" ? "requests" : "history")
                    }
                    className="inline-flex h-8 items-center rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                  >
                    {req.status === "pending" ? "Tinjau" : "Detail"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function PartnerSavedListSection({
  bookmarks,
  pendingSlug,
  onNavigate,
  onToggleBookmark,
}: {
  bookmarks: Business[];
  pendingSlug: string | null;
  onNavigate: (view: PartnerDashboardView) => void;
  onToggleBookmark: (slug: string) => Promise<void>;
}) {
  const previewItems = bookmarks.slice(0, 5);

  return (
    <section aria-labelledby="partner-saved-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-1.5">
          <h2
            id="partner-saved-heading"
            className="text-base font-semibold text-[#172720] sm:text-[17px]"
          >
            Bisnis Tersimpan
          </h2>
          {bookmarks.length > 0 ? (
            <span className="text-xs tabular-nums text-[#5C6B63]">
              ({bookmarks.length})
            </span>
          ) : null}
        </div>
        {bookmarks.length > 0 ? (
          <button
            type="button"
            onClick={() => onNavigate("saved")}
            className="text-xs font-medium text-[#123C30] transition-colors hover:underline"
          >
            Lihat Semua
          </button>
        ) : null}
      </div>

      {bookmarks.length === 0 ? (
        <div className="rounded-lg border border-[#E3E7E2] bg-white p-5">
          <h3 className="text-sm font-semibold text-[#172720]">
            Belum ada bisnis tersimpan
          </h3>
          <p className="mt-1 text-[13px] text-[#5C6B63]">
            Simpan profil UMKM saat menjelajah katalog agar mudah dievaluasi kembali.
          </p>
          <button
            type="button"
            onClick={() => onNavigate("explore")}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#123C30] hover:underline"
          >
            <Compass className="size-3.5" aria-hidden="true" />
            <span>Jelajahi UMKM</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E3E7E2] overflow-hidden rounded-lg border border-[#E3E7E2] bg-white">
          {previewItems.map((biz) => {
            const cover = resolveBusinessCover(biz.slug, biz.coverImage, biz.name);
            const isPending = pendingSlug === biz.slug;

            return (
              <article
                key={biz.id}
                className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#F7F8F5]/70"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <BusinessThumb
                    name={biz.name}
                    logo={biz.logo}
                    cover={cover}
                    className="size-10"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-semibold text-[#172720]">
                      {biz.name}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5C6B63]">
                      <span>{biz.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{biz.location}</span>
                      <span aria-hidden="true">·</span>
                      <span>{businessAge(biz.foundedYear)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <Link
                    href={ROUTES.business(biz.slug)}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                  >
                    <span>Lihat Profil</span>
                  </Link>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => void onToggleBookmark(biz.slug)}
                    aria-label={`Hapus ${biz.name} dari tersimpan`}
                    className="flex size-8 items-center justify-center rounded-md border border-[#E3E7E2] bg-white text-[#123C30] transition-colors hover:bg-[#EDF4EE] disabled:opacity-50"
                  >
                    <BookmarkCheck
                      className="size-3.5 fill-[#123C30]"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
