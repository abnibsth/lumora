"use client";

import { useState } from "react";
import Link from "next/link";
import { Dialog as DrawerPrimitive } from "radix-ui";
import {
  AlertCircle,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Loader2,
  MapPin,
  MessageSquare,
  Store,
  X,
} from "lucide-react";
import { AdminStatusIndicator, type AdminStatusTone } from "@/components/admin";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ROUTES } from "@/lib/constants";
import type {
  CollaborationHistoryDetail,
  CollaborationRequest,
  CollaborationStatus,
} from "@/types/collaboration";

export type LifecycleAction = "start" | "complete" | "cancel";

export const HISTORY_STATUS_META: Record<
  CollaborationStatus,
  { label: string; tone: AdminStatusTone; verifiedIcon?: boolean }
> = {
  pending: { label: "Menunggu", tone: "warning" },
  accepted: { label: "Disetujui", tone: "success" },
  in_progress: { label: "Berlangsung", tone: "success" },
  completed: { label: "Selesai", tone: "success", verifiedIcon: true },
  rejected: { label: "Ditolak", tone: "danger" },
  withdrawn: { label: "Ditarik", tone: "neutral" },
  cancelled: { label: "Dibatalkan", tone: "neutral" },
  expired: { label: "Kedaluwarsa", tone: "neutral" },
};

function formatLongDateID(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatDateTimeWIB(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })} WIB`;
}

function formatEventTitle(toStatus: string): string {
  switch (toStatus) {
    case "pending":
      return "Pengajuan kolaborasi dikirimkan";
    case "accepted":
      return "Pengajuan kolaborasi disetujui";
    case "in_progress":
      return "Pelaksanaan kemitraan dimulai";
    case "completed":
      return "Kemitraan dinyatakan selesai";
    case "rejected":
      return "Pengajuan kolaborasi ditolak";
    case "withdrawn":
      return "Pengajuan kolaborasi ditarik";
    case "cancelled":
      return "Kemitraan dibatalkan";
    case "expired":
      return "Pengajuan kedaluwarsa";
    default:
      return "Pembaruan status kemitraan";
  }
}

function eventDotColor(toStatus: string): string {
  switch (toStatus) {
    case "accepted":
    case "in_progress":
    case "completed":
      return "bg-[#123C30]";
    case "pending":
      return "bg-amber-500";
    case "rejected":
      return "bg-red-600";
    default:
      return "bg-[#94A3B8]";
  }
}

export function PartnershipDetailDrawer({
  open,
  onOpenChange,
  loading,
  error,
  detail,
  fallbackRequest,
  actionPending,
  messagingPending,
  onRetry,
  onOpenConversation,
  onNavigateToRequests,
  onLifecycleAction,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading: boolean;
  error: string | null;
  detail: CollaborationHistoryDetail | null;
  fallbackRequest: CollaborationRequest | null;
  actionPending: boolean;
  messagingPending: boolean;
  onRetry: () => void;
  onOpenConversation: (request: CollaborationRequest) => void;
  onNavigateToRequests?: () => void;
  onLifecycleAction: (
    action: LifecycleAction,
    requestId: string,
    note?: string,
  ) => Promise<void>;
}) {
  const [confirmAction, setConfirmAction] = useState<LifecycleAction | null>(
    null,
  );
  const [actionNote, setActionNote] = useState("");

  const activeRequest = detail?.request ?? fallbackRequest;
  const events = detail?.events ?? [];
  const statusInfo = activeRequest
    ? HISTORY_STATUS_META[activeRequest.status] ?? {
        label: activeRequest.status,
        tone: "neutral" as AdminStatusTone,
      }
    : null;

  const canMessage = Boolean(
    activeRequest &&
      (activeRequest.conversationId ||
        activeRequest.status === "pending" ||
        activeRequest.status === "accepted" ||
        activeRequest.status === "in_progress" ||
        activeRequest.status === "completed"),
  );

  const canStart = activeRequest?.status === "accepted";
  const canComplete = activeRequest?.status === "in_progress";
  const canCancel =
    activeRequest?.status === "accepted" ||
    activeRequest?.status === "in_progress";

  function openConfirm(action: LifecycleAction) {
    setActionNote("");
    setConfirmAction(action);
  }

  async function handleConfirmSubmit() {
    if (!confirmAction || !activeRequest) return;
    await onLifecycleAction(
      confirmAction,
      activeRequest.id,
      actionNote.trim() || undefined,
    );
    setConfirmAction(null);
    setActionNote("");
  }

  return (
    <>
      <DrawerPrimitive.Root
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !actionPending) {
            setConfirmAction(null);
            onOpenChange(false);
          }
        }}
      >
        <DrawerPrimitive.Portal>
          <DrawerPrimitive.Overlay className="fixed inset-0 z-50 bg-[#0D2E25]/35 backdrop-blur-[1px]" />
          <DrawerPrimitive.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[88vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border border-[#E3E7E2] bg-white text-[#172720] shadow-xl focus:outline-none">
            {/* Sticky Drawer Header */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E3E7E2] px-6 py-5">
              <div className="min-w-0 space-y-1.5">
                {activeRequest && statusInfo ? (
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5C6B63]">
                    <AdminStatusIndicator
                      tone={statusInfo.tone}
                      label={statusInfo.label}
                      verifiedIcon={statusInfo.verifiedIcon}
                    />
                    <span aria-hidden="true" className="text-[#C8D0C7]">
                      •
                    </span>
                    <span className="font-medium text-[#172720]">
                      {activeRequest.collaborationTypeLabel}
                    </span>
                  </div>
                ) : null}

                <DrawerPrimitive.Title className="text-lg font-semibold leading-snug tracking-tight text-[#172720]">
                  {activeRequest?.title || "Detail Riwayat Kemitraan"}
                </DrawerPrimitive.Title>
                <DrawerPrimitive.Description className="text-xs text-[#5C6B63]">
                  Ringkasan pengajuan dan catatan aktivitas kemitraan.
                </DrawerPrimitive.Description>
              </div>

              <DrawerPrimitive.Close
                aria-label="Tutup panel detail"
                className="flex size-8 shrink-0 items-center justify-center rounded-md border border-[#E3E7E2] bg-white text-[#5C6B63] transition-colors hover:bg-[#EDF4EE] hover:text-[#172720] focus-visible:outline-2 focus-visible:outline-[#123C30]"
              >
                <X className="size-4" aria-hidden="true" />
              </DrawerPrimitive.Close>
            </div>

            {/* Scrollable Drawer Body */}
            <div className="min-h-0 flex-1 overflow-y-auto px-6">
              {loading && !activeRequest ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-[#5C6B63]">
                  <Loader2
                    className="size-4 animate-spin text-[#123C30]"
                    aria-hidden="true"
                  />
                  <span>Memuat detail kemitraan...</span>
                </div>
              ) : error && !activeRequest ? (
                <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                  <AlertCircle
                    className="size-5 text-red-600"
                    aria-hidden="true"
                  />
                  <p className="text-sm text-red-700">{error}</p>
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex h-9 items-center rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-sm font-medium text-[#172720] hover:bg-[#EDF4EE]"
                  >
                    Coba lagi
                  </button>
                </div>
              ) : activeRequest ? (
                <div className="divide-y divide-[#E3E7E2]">
                  {/* Error banner if timeline detail fetch failed while fallback data is shown */}
                  {error ? (
                    <div
                      role="alert"
                      className="my-4 flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                    >
                      <span>{error}</span>
                      <button
                        type="button"
                        onClick={onRetry}
                        className="shrink-0 font-semibold underline hover:no-underline"
                      >
                        Muat ulang
                      </button>
                    </div>
                  ) : null}

                  {/* Section 1: Sender, Recipient & Dates */}
                  <section className="space-y-4 py-5">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-[#5C6B63]">
                          Pengirim
                        </p>
                        <div className="flex items-start gap-2">
                          {activeRequest.senderRole === "mitra" ? (
                            <Building2
                              className="mt-0.5 size-4 shrink-0 text-[#5C6B63]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Store
                              className="mt-0.5 size-4 shrink-0 text-[#5C6B63]"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#172720]">
                              {activeRequest.senderRole === "mitra"
                                ? activeRequest.partnerCompanyName ||
                                  activeRequest.senderName
                                : activeRequest.businessName ||
                                  activeRequest.senderName}
                            </p>
                            <p className="text-xs text-[#5C6B63]">
                              {activeRequest.senderName} ·{" "}
                              {activeRequest.senderRole === "mitra"
                                ? activeRequest.partnerType || "Mitra Bisnis"
                                : "Pemilik UMKM"}
                            </p>
                            {(activeRequest.senderRole === "mitra"
                              ? activeRequest.partnerLocation
                              : activeRequest.businessLocation) ? (
                              <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#5C6B63]">
                                <MapPin
                                  className="size-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  {activeRequest.senderRole === "mitra"
                                    ? activeRequest.partnerLocation
                                    : activeRequest.businessLocation}
                                </span>
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs font-medium text-[#5C6B63]">
                          Penerima
                        </p>
                        <div className="flex items-start gap-2">
                          {activeRequest.receiverRole === "umkm" ? (
                            <Store
                              className="mt-0.5 size-4 shrink-0 text-[#5C6B63]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Building2
                              className="mt-0.5 size-4 shrink-0 text-[#5C6B63]"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#172720]">
                              {activeRequest.receiverRole === "umkm"
                                ? activeRequest.businessName ||
                                  activeRequest.receiverName
                                : activeRequest.partnerCompanyName ||
                                  activeRequest.receiverName}
                            </p>
                            <p className="text-xs text-[#5C6B63]">
                              {activeRequest.receiverName}
                              {activeRequest.receiverRole === "umkm" &&
                              activeRequest.businessCategory
                                ? ` · ${activeRequest.businessCategory}`
                                : activeRequest.receiverRole === "mitra" &&
                                    activeRequest.partnerType
                                  ? ` · ${activeRequest.partnerType}`
                                  : ""}
                            </p>
                            {activeRequest.businessSlug ? (
                              <Link
                                href={ROUTES.business(
                                  activeRequest.businessSlug,
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#123C30] hover:underline"
                              >
                                <span>
                                  Profil{" "}
                                  {activeRequest.businessName || "Bisnis"}
                                </span>
                                <ExternalLink
                                  className="size-3 shrink-0"
                                  aria-hidden="true"
                                />
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 border-t border-[#E3E7E2] pt-3.5 text-xs">
                      <div>
                        <span className="block text-[#5C6B63]">
                          Tanggal Pengajuan
                        </span>
                        <span className="mt-0.5 inline-flex items-center gap-1 font-medium tabular-nums text-[#172720]">
                          <Calendar
                            className="size-3.5 text-[#5C6B63]"
                            aria-hidden="true"
                          />
                          <span>
                            {formatLongDateID(activeRequest.createdAt)}
                          </span>
                        </span>
                      </div>
                      <div>
                        <span className="block text-[#5C6B63]">
                          Terakhir Diperbarui
                        </span>
                        <span className="mt-0.5 block font-medium tabular-nums text-[#172720]">
                          {formatLongDateID(
                            activeRequest.updatedAt || activeRequest.createdAt,
                          )}
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* Section 2: Introductory Message & Proposal Details */}
                  <section className="space-y-4 py-5">
                    <div>
                      <h3 className="text-sm font-semibold text-[#172720]">
                        Pesan Pengantar
                      </h3>
                      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#172720]">
                        {activeRequest.message}
                      </p>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-[#172720]">
                        Rincian Proposal
                      </h3>
                      {activeRequest.proposalDetail?.trim() ? (
                        <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#172720]">
                          {activeRequest.proposalDetail}
                        </p>
                      ) : (
                        <p className="mt-1.5 text-sm text-[#5C6B63]">
                          Tidak ada rincian proposal tambahan.
                        </p>
                      )}
                    </div>
                  </section>

                  {/* Section 3: Actual Partnership Activity Timeline */}
                  <section className="py-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#172720]">
                        Timeline Aktivitas
                      </h3>
                      {loading ? (
                        <span className="inline-flex items-center gap-1.5 text-xs text-[#5C6B63]">
                          <Loader2
                            className="size-3.5 animate-spin text-[#123C30]"
                            aria-hidden="true"
                          />
                          <span>Memuat riwayat...</span>
                        </span>
                      ) : null}
                    </div>

                    {!loading && events.length === 0 ? (
                      <div className="mt-3 space-y-1 text-xs text-[#5C6B63]">
                        <p>
                          Belum ada catatan perubahan status tambahan yang
                          tersimpan untuk pengajuan ini.
                        </p>
                        <p className="tabular-nums">
                          Status saat ini:{" "}
                          <strong className="font-medium text-[#172720]">
                            {statusInfo?.label}
                          </strong>{" "}
                          (diperbarui{" "}
                          {formatDateTimeWIB(
                            activeRequest.updatedAt || activeRequest.createdAt,
                          )}
                          )
                        </p>
                      </div>
                    ) : (
                      <ol className="relative ml-2 mt-4 space-y-4 border-l border-[#E3E7E2] pl-5">
                        {events.map((ev) => (
                          <li key={ev.id} className="relative">
                            <span
                              aria-hidden="true"
                              className={`absolute -left-[25px] top-1.5 size-2.5 rounded-full ring-4 ring-white ${eventDotColor(
                                ev.toStatus,
                              )}`}
                            />
                            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                              <p className="text-[13px] font-medium text-[#172720]">
                                {formatEventTitle(ev.toStatus)}
                              </p>
                              <time className="shrink-0 text-xs tabular-nums text-[#5C6B63]">
                                {formatDateTimeWIB(ev.createdAt)}
                              </time>
                            </div>
                            {ev.reason ? (
                              <p className="mt-1 text-xs leading-relaxed text-[#5C6B63]">
                                {ev.reason}
                              </p>
                            ) : null}
                            {ev.actorName ? (
                              <p className="mt-0.5 text-xs text-[#5C6B63]">
                                {ev.actorName} (
                                {ev.actorRole === "umkm" ? "UMKM" : "Mitra"})
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ol>
                    )}
                  </section>
                </div>
              ) : null}
            </div>

            {/* Sticky Contextual Actions Footer */}
            {activeRequest ? (
              <div className="shrink-0 space-y-3 border-t border-[#E3E7E2] bg-[#F7F8F5] px-6 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {canMessage ? (
                      <button
                        type="button"
                        disabled={messagingPending || actionPending}
                        onClick={() => onOpenConversation(activeRequest)}
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-sm font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] focus-visible:outline-2 focus-visible:outline-[#123C30] disabled:opacity-50"
                      >
                        {messagingPending ? (
                          <Loader2
                            className="size-4 animate-spin text-[#123C30]"
                            aria-hidden="true"
                          />
                        ) : (
                          <MessageSquare
                            className="size-4 text-[#123C30]"
                            aria-hidden="true"
                          />
                        )}
                        <span>Buka Percakapan</span>
                      </button>
                    ) : null}

                    {onNavigateToRequests ? (
                      <button
                        type="button"
                        disabled={actionPending}
                        onClick={() => {
                          onOpenChange(false);
                          onNavigateToRequests();
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-sm font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] focus-visible:outline-2 focus-visible:outline-[#123C30] disabled:opacity-50"
                      >
                        <ClipboardList
                          className="size-4 text-[#5C6B63]"
                          aria-hidden="true"
                        />
                        <span>Lihat Pengajuan</span>
                        <ArrowUpRight
                          className="size-3.5 text-[#5C6B63]"
                          aria-hidden="true"
                        />
                      </button>
                    ) : null}
                  </div>
                </div>

                {canStart || canComplete || canCancel ? (
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E3E7E2] pt-3">
                    {canCancel ? (
                      <button
                        type="button"
                        disabled={actionPending || messagingPending}
                        onClick={() => openConfirm("cancel")}
                        className="inline-flex h-9 items-center rounded-lg border border-red-200 bg-white px-3.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
                      >
                        Batalkan Kemitraan
                      </button>
                    ) : null}

                    {canStart ? (
                      <button
                        type="button"
                        disabled={actionPending || messagingPending}
                        onClick={() => openConfirm("start")}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#123C30] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0D2E25] disabled:opacity-50"
                      >
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                        <span>Mulai Kemitraan</span>
                      </button>
                    ) : null}

                    {canComplete ? (
                      <button
                        type="button"
                        disabled={actionPending || messagingPending}
                        onClick={() => openConfirm("complete")}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#123C30] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0D2E25] disabled:opacity-50"
                      >
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                        <span>Selesaikan Kemitraan</span>
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </DrawerPrimitive.Content>
        </DrawerPrimitive.Portal>
      </DrawerPrimitive.Root>

      {/* Lifecycle Action Confirmation Dialog */}
      <Dialog
        open={confirmAction !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !actionPending) {
            setConfirmAction(null);
          }
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] max-w-md gap-0 overflow-hidden rounded-lg border border-[#E3E7E2] bg-white p-0 shadow-lg">
          {confirmAction && activeRequest ? (
            <>
              <DialogHeader className="px-6 pb-4 pt-5 text-left">
                <DialogTitle className="text-base font-semibold text-[#172720]">
                  {confirmAction === "start"
                    ? "Mulai pelaksanaan kemitraan?"
                    : confirmAction === "complete"
                      ? "Tandai kemitraan sebagai selesai?"
                      : "Batalkan kemitraan ini?"}
                </DialogTitle>
                <DialogDescription className="mt-1.5 text-sm leading-relaxed text-[#5C6B63]">
                  {confirmAction === "start"
                    ? `Status "${activeRequest.title}" akan diperbarui menjadi Berlangsung dan dicatat pada timeline aktivitas.`
                    : confirmAction === "complete"
                      ? `Status "${activeRequest.title}" akan diperbarui menjadi Selesai dan pihak terkait akan menerima pemberitahuan.`
                      : `Status "${activeRequest.title}" akan diperbarui menjadi Dibatalkan dan dicatat pada riwayat kemitraan.`}
                </DialogDescription>
              </DialogHeader>

              {confirmAction === "complete" || confirmAction === "cancel" ? (
                <div className="px-6 pb-4">
                  <label
                    htmlFor="history-lifecycle-note"
                    className="block text-xs font-medium text-[#172720]"
                  >
                    {confirmAction === "complete"
                      ? "Catatan penyelesaian (opsional)"
                      : "Alasan pembatalan (opsional)"}
                  </label>
                  <textarea
                    id="history-lifecycle-note"
                    rows={3}
                    value={actionNote}
                    onChange={(e) => setActionNote(e.target.value)}
                    placeholder={
                      confirmAction === "complete"
                        ? "Contoh: Seluruh target kerja sama telah terpenuhi."
                        : "Contoh: Dibatalkan berdasarkan kesepakatan bersama."
                    }
                    className="mt-1.5 w-full rounded-lg border border-[#E3E7E2] bg-white px-3 py-2 text-sm text-[#172720] placeholder:text-[#5C6B63] focus:border-[#123C30] focus:outline-none"
                  />
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 border-t border-[#E3E7E2] bg-[#F7F8F5] px-6 py-3.5">
                <button
                  type="button"
                  disabled={actionPending}
                  onClick={() => setConfirmAction(null)}
                  className="inline-flex h-9 items-center rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-sm font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={actionPending}
                  onClick={() => void handleConfirmSubmit()}
                  className={`inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium text-white transition-colors disabled:opacity-50 ${
                    confirmAction === "cancel"
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-[#123C30] hover:bg-[#0D2E25]"
                  }`}
                >
                  {actionPending
                    ? "Memproses..."
                    : confirmAction === "start"
                      ? "Ya, Mulai Kemitraan"
                      : confirmAction === "complete"
                        ? "Ya, Selesaikan"
                        : "Ya, Batalkan"}
                </button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
