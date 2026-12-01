"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Handshake,
  Loader2,
  Play,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  acceptCollaborationApi,
  fetchCollaborationDetail,
  rejectCollaborationApi,
  reportConversationApi,
} from "@/lib/api";
import type {
  CollaborationCard,
  CollaborationRequest,
  CollaborationStatus,
  ConversationReportReason,
} from "@/types/collaboration";
import type { User } from "@/types/user";

function extractInitials(label?: string): string {
  const cleaned = (label || "").trim();
  if (!cleaned) return "LM";
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function ConversationAvatar({
  name,
  src,
  contain = false,
  className = "size-10",
}: {
  name: string;
  src?: string;
  contain?: boolean;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cleanedSrc = src?.trim() || "";

  if (cleanedSrc && failedSrc !== cleanedSrc) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden rounded-lg border border-[#E3E7E2] bg-[#EDF4EE] ${className}`}
      >
        <Image
          src={cleanedSrc}
          alt={name}
          fill
          unoptimized
          sizes="44px"
          className={contain ? "object-contain p-1" : "object-cover"}
          onError={() => setFailedSrc(cleanedSrc)}
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-lg border border-[#E3E7E2] bg-[#EDF4EE] text-xs font-semibold tracking-tight text-[#123C30] ${className}`}
    >
      {extractInitials(name)}
    </div>
  );
}

export function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatConversationTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return formatMessageTime(iso);
  }
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) {
    return "Kemarin";
  }
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
  });
}

export function formatDateSeparator(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return "Hari ini";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Kemarin";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function isDifferentDay(prevIso?: string, currIso?: string): boolean {
  if (!prevIso || !currIso) return true;
  const a = new Date(prevIso);
  const b = new Date(currIso);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return false;
  return a.toDateString() !== b.toDateString();
}

export function ProposalStatusBadge({ status }: { status: CollaborationStatus }) {
  switch (status) {
    case "pending":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
          <Clock className="size-3 shrink-0" aria-hidden="true" />
          <span>Menunggu Respons</span>
        </span>
      );
    case "accepted":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
          <CheckCircle2 className="size-3 shrink-0" aria-hidden="true" />
          <span>Disetujui</span>
        </span>
      );
    case "in_progress":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#D1E3D5] bg-[#EDF4EE] px-2 py-0.5 text-[11px] font-medium text-[#123C30]">
          <Play className="size-3 shrink-0" aria-hidden="true" />
          <span>Berlangsung</span>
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
    case "withdrawn":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#E3E7E2] bg-[#F7F8F5] px-2 py-0.5 text-[11px] font-medium text-[#5C6B63]">
          <XCircle className="size-3 shrink-0" aria-hidden="true" />
          <span>Ditarik</span>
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

export function CollaborationEventCard({
  card,
  onViewDetail,
}: {
  card: CollaborationCard;
  onViewDetail: (requestId: string) => void;
}) {
  const submittedDate = new Date(card.createdAt).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="mx-auto my-2 w-full max-w-md rounded-lg border border-[#E3E7E2] bg-white p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5C6B63]">
          <Handshake className="size-3.5 text-[#123C30]" aria-hidden="true" />
          <span>Proposal Kolaborasi</span>
        </div>
        <ProposalStatusBadge status={card.status} />
      </div>

      <h4 className="mt-2 text-sm font-semibold text-[#172720] leading-snug">
        {card.title}
      </h4>

      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#5C6B63]">
        <span>{card.collaborationTypeLabel || card.collaborationType}</span>
        <span aria-hidden="true">·</span>
        <span>Diajukan {submittedDate}</span>
      </div>

      <div className="mt-3 border-t border-[#E3E7E2] pt-2.5 flex items-center justify-between gap-2">
        <span className="text-[11px] text-[#5C6B63]">
          Status disinkronkan dari data kolaborasi
        </span>
        <button
          type="button"
          onClick={() => onViewDetail(card.id)}
          className="inline-flex items-center gap-1 rounded-md border border-[#E3E7E2] bg-[#F7F8F5] px-2.5 py-1 text-xs font-medium text-[#123C30] transition-colors hover:bg-[#EDF4EE]"
        >
          <FileText className="size-3" aria-hidden="true" />
          <span>Lihat Detail</span>
        </button>
      </div>
    </div>
  );
}

export function ProposalDetailDialog({
  requestId,
  currentUser,
  onClose,
  onStatusChanged,
  onNavigateRequests,
  onNavigateHistory,
}: {
  requestId: string | null;
  currentUser: User;
  onClose: () => void;
  onStatusChanged: () => void;
  onNavigateRequests?: () => void;
  onNavigateHistory?: () => void;
}) {
  const [detail, setDetail] = useState<CollaborationRequest | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acting, setActing] = useState<"accept" | "reject" | null>(null);

  useEffect(() => {
    if (!requestId) {
      setDetail(null);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    fetchCollaborationDetail(requestId).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.ok && res.request) {
        setDetail(res.request);
      } else {
        setError(res.error || "Gagal memuat detail proposal.");
      }
    });
    return () => {
      active = false;
    };
  }, [requestId]);

  const canRespond =
    detail &&
    detail.status === "pending" &&
    detail.receiverUserId === currentUser.id;

  async function handleAccept() {
    if (!detail) return;
    setActing("accept");
    setError(null);
    const res = await acceptCollaborationApi(detail.id);
    setActing(null);
    if (!res.ok || !res.request) {
      setError(res.error || "Gagal menyetujui proposal.");
      return;
    }
    setDetail(res.request);
    onStatusChanged();
  }

  async function handleReject() {
    if (!detail) return;
    setActing("reject");
    setError(null);
    const res = await rejectCollaborationApi(
      detail.id,
      "Belum sesuai dengan rencana saat ini",
    );
    setActing(null);
    if (!res.ok || !res.request) {
      setError(res.error || "Gagal menolak proposal.");
      return;
    }
    setDetail(res.request);
    onStatusChanged();
  }

  return (
    <Dialog open={Boolean(requestId)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto rounded-lg border border-[#E3E7E2] bg-white p-5 sm:p-6 shadow-lg">
        <DialogHeader className="space-y-1 border-b border-[#E3E7E2] pb-3 text-left">
          <DialogTitle className="text-base font-semibold text-[#172720]">
            Detail Proposal Kolaborasi
          </DialogTitle>
          <DialogDescription className="text-xs text-[#5C6B63]">
            Informasi proposal yang tercatat pada sistem kemitraan LUMORA.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#5C6B63]">
            <Loader2 className="size-4 animate-spin text-[#123C30]" aria-hidden="true" />
            <span>Memuat detail proposal...</span>
          </div>
        ) : error && !detail ? (
          <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
            {error}
          </div>
        ) : detail ? (
          <div className="space-y-4 pt-2">
            {error ? (
              <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-[#172720]">{detail.title}</h3>
                <p className="mt-0.5 text-xs text-[#5C6B63]">
                  {detail.collaborationTypeLabel} · Diajukan oleh {detail.senderName}
                </p>
              </div>
              <ProposalStatusBadge status={detail.status} />
            </div>

            <div className="rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] p-3.5 space-y-2.5">
              <div>
                <p className="text-[11px] font-medium text-[#5C6B63]">Pesan Pengantar</p>
                <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-[#172720]">
                  {detail.message}
                </p>
              </div>
              {detail.proposalDetail ? (
                <div className="border-t border-[#E3E7E2] pt-2.5">
                  <p className="text-[11px] font-medium text-[#5C6B63]">Rincian Rencana Kerja Sama</p>
                  <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-[#172720]">
                    {detail.proposalDetail}
                  </p>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E7E2] pt-3">
              <div className="flex items-center gap-2">
                {onNavigateRequests ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateRequests();
                    }}
                    className="text-xs font-medium text-[#123C30] hover:underline"
                  >
                    Kelola di Permintaan
                  </button>
                ) : null}
                {onNavigateHistory ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateHistory();
                    }}
                    className="text-xs font-medium text-[#5C6B63] hover:text-[#123C30]"
                  >
                    Riwayat
                  </button>
                ) : null}
              </div>

              {canRespond ? (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={acting !== null}
                    onClick={() => void handleReject()}
                    className="h-8 rounded-lg border-rose-200 bg-white px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    {acting === "reject" ? "Memproses..." : "Tolak"}
                  </Button>
                  <Button
                    type="button"
                    disabled={acting !== null}
                    onClick={() => void handleAccept()}
                    className="h-8 rounded-lg bg-[#123C30] px-3 text-xs font-medium text-white hover:bg-[#0D2E25]"
                  >
                    {acting === "accept" ? "Memproses..." : "Setujui Proposal"}
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="h-8 rounded-lg border-[#E3E7E2] px-3 text-xs font-medium text-[#172720]"
                >
                  Tutup
                </Button>
              )}
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

const REPORT_REASONS: { value: ConversationReportReason; label: string }[] = [
  { value: "spam", label: "Spam atau promosi berulang" },
  { value: "fraud", label: "Indikasi penipuan atau informasi palsu" },
  { value: "harassment", label: "Pelecehan atau bahasa tidak sopan" },
  { value: "inappropriate", label: "Konten tidak pantas untuk diskusi bisnis" },
  { value: "other", label: "Lainnya" },
];

export function ReportConversationDialog({
  conversationId,
  counterpartName,
  onClose,
}: {
  conversationId: string | null;
  counterpartName: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<ConversationReportReason>("spam");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (conversationId) {
      setReason("spam");
      setDetails("");
      setError(null);
      setDone(false);
    }
  }, [conversationId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!conversationId) return;
    setSubmitting(true);
    setError(null);
    const res = await reportConversationApi(conversationId, {
      reason,
      details: details.trim() || undefined,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || "Gagal mengirim laporan.");
      return;
    }
    setDone(true);
    setTimeout(() => {
      onClose();
    }, 1200);
  }

  return (
    <Dialog open={Boolean(conversationId)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md rounded-lg border border-[#E3E7E2] bg-white p-5 shadow-lg">
        <DialogHeader className="space-y-1 border-b border-[#E3E7E2] pb-3 text-left">
          <DialogTitle className="text-base font-semibold text-[#172720]">
            Laporkan Percakapan
          </DialogTitle>
          <DialogDescription className="text-xs text-[#5C6B63]">
            Laporkan komunikasi yang tidak sesuai dari {counterpartName} untuk ditinjau tim LUMORA.
          </DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="space-y-2 py-6 text-center">
            <CheckCircle2 className="mx-auto size-8 text-[#123C30]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[#172720]">Laporan Diterima</p>
            <p className="text-xs text-[#5C6B63]">
              Terima kasih. Laporan Anda telah dicatat untuk peninjauan lebih lanjut.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {error ? (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </div>
            ) : null}

            <div>
              <label htmlFor="report-reason" className="mb-1.5 block text-xs font-medium text-[#172720]">
                Alasan Laporan
              </label>
              <select
                id="report-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as ConversationReportReason)}
                className="h-9 w-full rounded-lg border border-[#CFD6CE] bg-white px-3 text-sm text-[#172720] focus:border-[#123C30] focus:outline-none"
              >
                {REPORT_REASONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-details" className="mb-1.5 block text-xs font-medium text-[#172720]">
                Keterangan Tambahan (Opsional)
              </label>
              <textarea
                id="report-details"
                rows={3}
                maxLength={1000}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Jelaskan secara singkat kendala atau pelanggaran yang Anda temui..."
                className="w-full rounded-lg border border-[#CFD6CE] bg-white p-2.5 text-sm text-[#172720] focus:border-[#123C30] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#E3E7E2] pt-3">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={onClose}
                className="h-8 rounded-lg border-[#E3E7E2] px-3 text-xs font-medium text-[#172720]"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="h-8 rounded-lg bg-rose-700 px-3.5 text-xs font-medium text-white hover:bg-rose-800"
              >
                {submitting ? "Mengirim..." : "Kirim Laporan"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
