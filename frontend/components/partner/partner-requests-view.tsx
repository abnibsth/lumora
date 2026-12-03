"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Handshake,
  Loader2,
  MapPin,
  MessageSquare,
  Store,
  X,
} from "lucide-react";
import {
  AdminFilterDropdown,
  AdminSearchInput,
  AdminStatusIndicator,
  AdminTabs,
  type AdminStatusTone,
} from "@/components/admin";
import { ConversationAvatar } from "@/components/messaging/messaging-helpers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  acceptCollaborationApi,
  ensureCollaborationConversationApi,
  fetchCollaborationHistoryStats,
  fetchCollaborationStats,
  fetchInboxConversations,
  fetchIncomingCollaborations,
  fetchOutgoingCollaborations,
  rejectCollaborationApi,
  withdrawCollaborationApi,
} from "@/lib/api";
import { resolveBusinessCover } from "@/lib/business";
import { ROUTES } from "@/lib/constants";
import type {
  CollaborationHistoryStats,
  CollaborationRequest,
  CollaborationStatus,
} from "@/types/collaboration";
import type { User } from "@/types/user";

type RequestTab = "incoming" | "outgoing";
type StatusFilter = "Semua" | "pending" | "accepted" | "rejected" | "withdrawn";
type ConfirmActionType = "accept" | "reject" | "withdraw";

interface SummaryMetrics {
  total: number;
  pending: number;
  accepted: number;
  declinedOrWithdrawn: number;
}

const PAGE_SIZE = 15;

export const COLLABORATION_STATUS_FILTER_OPTIONS: Array<{
  value: StatusFilter;
  label: string;
}> = [
  { value: "Semua", label: "Semua status" },
  { value: "pending", label: "Menunggu" },
  { value: "accepted", label: "Diterima" },
  { value: "rejected", label: "Ditolak" },
  { value: "withdrawn", label: "Ditarik" },
];

export function computeSummaryFromHistoryStats(
  stats: CollaborationHistoryStats,
): SummaryMetrics {
  return {
    total: stats.total,
    pending: stats.pending,
    accepted: stats.accepted + stats.inProgress + stats.completed,
    declinedOrWithdrawn: stats.rejected + stats.cancelled,
  };
}

const STATUS_META: Record<
  CollaborationStatus,
  { label: string; tone: AdminStatusTone; verifiedIcon?: boolean }
> = {
  pending: { label: "Menunggu", tone: "warning" },
  accepted: { label: "Diterima", tone: "success", verifiedIcon: true },
  in_progress: { label: "Berlangsung", tone: "success" },
  completed: { label: "Selesai", tone: "success", verifiedIcon: true },
  rejected: { label: "Ditolak", tone: "danger" },
  withdrawn: { label: "Ditarik", tone: "neutral" },
  cancelled: { label: "Dibatalkan", tone: "neutral" },
  expired: { label: "Kedaluwarsa", tone: "neutral" },
};

function formatShortDateID(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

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

export function getCounterpartyInfo(
  req: CollaborationRequest,
  isIncoming: boolean,
) {
  if (isIncoming) {
    const senderOrg =
      req.senderRole === "mitra"
        ? req.partnerCompanyName || req.senderName
        : req.businessName || req.senderName;
    const avatarSrc =
      req.senderRole === "mitra"
        ? req.partnerLogo || undefined
        : req.businessSlug
          ? resolveBusinessCover(
              req.businessSlug,
              req.businessCoverImage,
              req.businessName,
            )
          : req.businessCoverImage || undefined;
    return {
      primaryName: senderOrg || req.senderName,
      personName: req.senderName,
      role: req.senderRole,
      location:
        req.senderRole === "mitra" ? req.partnerLocation : req.businessLocation,
      avatarSrc,
      isLogo: req.senderRole === "mitra" && Boolean(req.partnerLogo),
    };
  }

  const targetOrg =
    req.receiverRole === "umkm"
      ? req.businessName || req.receiverName
      : req.partnerCompanyName || req.receiverName;
  const avatarSrc =
    req.receiverRole === "umkm"
      ? req.businessSlug
        ? resolveBusinessCover(
            req.businessSlug,
            req.businessCoverImage,
            req.businessName,
          )
        : req.businessCoverImage || undefined
      : req.partnerLogo || undefined;

  return {
    primaryName: targetOrg || req.receiverName,
    personName: req.receiverName,
    role: req.receiverRole,
    location:
      req.receiverRole === "umkm" ? req.businessLocation : req.partnerLocation,
    avatarSrc,
    isLogo: req.receiverRole === "mitra" && Boolean(req.partnerLogo),
  };
}

export function PartnerRequestsView({
  user,
  onNavigateToInbox,
  onOpenDirectMessage,
  onStatusChanged,
}: {
  user?: User;
  onNavigateToInbox: (conversationId?: string) => void;
  onOpenDirectMessage?: (businessSlug: string) => void;
  onStatusChanged?: () => void;
}) {
  const [tab, setTab] = useState<RequestTab>("incoming");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [requests, setRequests] = useState<CollaborationRequest[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [tabCounts, setTabCounts] = useState<{
    incoming?: number;
    outgoing?: number;
  }>({});
  const [summary, setSummary] = useState<SummaryMetrics>({
    total: 0,
    pending: 0,
    accepted: 0,
    declinedOrWithdrawn: 0,
  });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionPendingId, setActionPendingId] = useState<string | null>(null);
  const [messagingPendingId, setMessagingPendingId] = useState<string | null>(
    null,
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [confirmState, setConfirmState] = useState<{
    action: ConfirmActionType;
    request: CollaborationRequest;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const [, startTransition] = useTransition();

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [historyStatsRes, listRes] = await Promise.all([
        fetchCollaborationHistoryStats(),
        tab === "incoming"
          ? fetchIncomingCollaborations({
              status: statusFilter !== "Semua" ? statusFilter : undefined,
              q: searchQuery.trim() || undefined,
              page,
              limit: PAGE_SIZE,
            })
          : fetchOutgoingCollaborations({
              status: statusFilter !== "Semua" ? statusFilter : undefined,
              q: searchQuery.trim() || undefined,
              page,
              limit: PAGE_SIZE,
            }),
      ]);

      if (historyStatsRes.ok && historyStatsRes.stats) {
        setSummary(computeSummaryFromHistoryStats(historyStatsRes.stats));
      } else {
        const fallbackRes = await fetchCollaborationStats();
        if (fallbackRes.ok && fallbackRes.stats) {
          setSummary({
            total: fallbackRes.stats.total,
            pending: fallbackRes.stats.pending,
            accepted: fallbackRes.stats.accepted,
            declinedOrWithdrawn: fallbackRes.stats.rejected,
          });
        }
      }

      if (listRes.ok && listRes.data) {
        const nextItems = listRes.data.items;
        setRequests(nextItems);
        setTotalItems(listRes.data.total);
        if (statusFilter === "Semua" && !searchQuery.trim()) {
          setTabCounts((prev) => ({
            ...prev,
            [tab]: listRes.data!.total,
          }));
        }
        setSelectedId((prev) => {
          if (prev && nextItems.some((item) => item.id === prev)) return prev;
          return nextItems[0]?.id ?? null;
        });
      } else {
        setLoadError(
          listRes.error || "Gagal memuat daftar permintaan kolaborasi.",
        );
      }
    } catch {
      setLoadError("Gagal terhubung ke server untuk memuat data kolaborasi.");
    } finally {
      setLoading(false);
    }
  }, [tab, statusFilter, searchQuery, page]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      startTransition(() => {
        if (active) {
          void loadData();
        }
      });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [loadData]);

  const selectedRequest = useMemo(() => {
    if (!requests.length) return null;
    return requests.find((r) => r.id === selectedId) ?? requests[0] ?? null;
  }, [requests, selectedId]);

  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const isIncomingTab = tab === "incoming";

  function handleTabChange(nextTab: RequestTab) {
    if (nextTab === tab) return;
    setTab(nextTab);
    setStatusFilter("Semua");
    setPage(1);
    setSelectedId(null);
    setMobileDetailOpen(false);
    setFeedback(null);
  }

  function handleStatusFilterChange(next: string) {
    setStatusFilter(next as StatusFilter);
    setPage(1);
    setMobileDetailOpen(false);
  }

  function handleSearchChange(next: string) {
    setSearchQuery(next);
    setPage(1);
  }

  function handleSelectRequest(req: CollaborationRequest) {
    setSelectedId(req.id);
    setMobileDetailOpen(true);
    setFeedback(null);
  }

  function openConfirm(action: ConfirmActionType, request: CollaborationRequest) {
    setRejectReason("");
    setConfirmState({ action, request });
  }

  async function executeConfirmedAction() {
    if (!confirmState) return;
    const { action, request } = confirmState;
    setActionPendingId(request.id);
    setFeedback(null);

    if (action === "accept") {
      const res = await acceptCollaborationApi(request.id);
      setActionPendingId(null);
      setConfirmState(null);
      if (!res.ok || !res.request) {
        setFeedback({
          type: "error",
          message: res.error || "Gagal menerima pengajuan kolaborasi.",
        });
        return;
      }
      setFeedback({
        type: "success",
        message:
          "Pengajuan kolaborasi diterima. Anda dapat melanjutkan diskusi melalui menu Pesan.",
      });
      onStatusChanged?.();
      void loadData();
      return;
    }

    if (action === "reject") {
      const res = await rejectCollaborationApi(
        request.id,
        rejectReason.trim() || "Tidak sesuai kriteria saat ini",
      );
      setActionPendingId(null);
      setConfirmState(null);
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: res.error || "Gagal menolak pengajuan kolaborasi.",
        });
        return;
      }
      setFeedback({
        type: "success",
        message: "Pengajuan kolaborasi telah ditolak.",
      });
      onStatusChanged?.();
      void loadData();
      return;
    }

    const res = await withdrawCollaborationApi(request.id);
    setActionPendingId(null);
    setConfirmState(null);
    if (!res.ok) {
      setFeedback({
        type: "error",
        message: res.error || "Gagal menarik pengajuan kolaborasi.",
      });
      return;
    }
    setFeedback({
      type: "success",
      message: "Pengajuan kolaborasi berhasil ditarik.",
    });
    onStatusChanged?.();
    void loadData();
  }

  async function handleMessageRequest(req: CollaborationRequest) {
    setFeedback(null);

    // 1. Existing linked conversation: open directly without duplicating
    if (req.conversationId) {
      onNavigateToInbox(req.conversationId);
      return;
    }

    // 2. Mitra role with target businessSlug: reuse existing direct lookup/draft flow
    if (user?.role === "mitra" && req.businessSlug && onOpenDirectMessage) {
      onOpenDirectMessage(req.businessSlug);
      return;
    }

    setMessagingPendingId(req.id);
    try {
      // 3. Check if a shared conversation already exists in Inbox for this counterparty/business
      const convRes = await fetchInboxConversations();
      if (convRes.ok && convRes.conversations) {
        const otherUserId =
          user?.id && req.senderUserId === user.id
            ? req.receiverUserId
            : req.senderUserId;
        const matched = convRes.conversations.find((c) => {
          if (req.businessId && c.businessId) {
            return (
              c.businessId === req.businessId &&
              c.otherParticipantId === otherUserId
            );
          }
          return c.otherParticipantId === otherUserId;
        });
        if (matched) {
          setMessagingPendingId(null);
          onNavigateToInbox(matched.id);
          return;
        }
      }

      // 4. Create or link the unique shared conversation without altering request status
      const ensured = await ensureCollaborationConversationApi(req.id);
      setMessagingPendingId(null);
      if (ensured.ok && ensured.conversationId) {
        setRequests((prev) =>
          prev.map((item) =>
            item.id === req.id
              ? { ...item, conversationId: ensured.conversationId }
              : item,
          ),
        );
        onStatusChanged?.();
        onNavigateToInbox(ensured.conversationId);
        return;
      }

      setFeedback({
        type: "error",
        message:
          ensured.status === 404
            ? "Percakapan langsung sebelum persetujuan memerlukan pembaruan backend terbaru. Anda tetap dapat menerima pengajuan untuk membuka jalur pesan."
            : ensured.error || "Gagal membuka percakapan untuk pengajuan ini.",
      });
    } catch {
      setMessagingPendingId(null);
      setFeedback({
        type: "error",
        message: "Gagal membuka percakapan. Silakan coba lagi.",
      });
    }
  }

  const numberFormatter = useMemo(() => new Intl.NumberFormat("id-ID"), []);

  const summaryItems = [
    { label: "Total Pengajuan", value: summary.total },
    { label: "Menunggu", value: summary.pending },
    { label: "Diterima", value: summary.accepted },
    { label: "Ditolak / Ditarik", value: summary.declinedOrWithdrawn },
  ];

  const selectedStatus = selectedRequest
    ? STATUS_META[selectedRequest.status] ?? {
        label: selectedRequest.status,
        tone: "neutral" as AdminStatusTone,
      }
    : null;

  const isActionBusy =
    selectedRequest !== null && actionPendingId === selectedRequest.id;
  const isMessagingBusy =
    selectedRequest !== null && messagingPendingId === selectedRequest.id;

  const canMessageSelected = Boolean(
    selectedRequest &&
      (selectedRequest.conversationId ||
        selectedRequest.status === "pending" ||
        selectedRequest.status === "accepted" ||
        selectedRequest.status === "in_progress" ||
        selectedRequest.status === "completed"),
  );

  return (
    <div className="w-full space-y-5 pb-8">
      {/* Simple unboxed page header */}
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[#172720]">
          Permintaan Kolaborasi
        </h1>
        <p className="text-sm text-[#5C6B63]">
          Tinjau dan kelola pengajuan kemitraan bisnis Anda.
        </p>
      </header>

      {/* Compact inline summary strip (neutral typography, real backend data) */}
      <section
        aria-label="Ringkasan pengajuan kolaborasi"
        className="overflow-hidden rounded-lg border border-[#E3E7E2] bg-white"
      >
        <div className="grid grid-cols-2 divide-y divide-[#E3E7E2] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {summaryItems.map((item, idx) => (
            <div
              key={item.label}
              className={`px-4 py-3.5 sm:px-5 ${
                idx % 2 === 1 ? "border-l border-[#E3E7E2] sm:border-l-0" : ""
              }`}
            >
              <p className="text-xs font-medium text-[#5C6B63]">{item.label}</p>
              <p className="mt-1.5 text-2xl font-semibold leading-none tracking-tight tabular-nums text-[#172720]">
                {numberFormatter.format(item.value)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Inline feedback banner */}
      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-[13px] font-medium ${
            feedback.type === "success"
              ? "border-[#CFE0D4] bg-[#EDF4EE] text-[#123C30]"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2
                className="size-4 shrink-0 text-[#123C30]"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="size-4 shrink-0 text-red-600"
                aria-hidden="true"
              />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Tutup pemberitahuan"
            className="rounded p-1 text-current/70 transition-colors hover:bg-black/5 hover:text-current"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Simple underline direction tabs */}
      <AdminTabs<RequestTab>
        ariaLabel="Arah permintaan kolaborasi"
        value={tab}
        onChange={handleTabChange}
        tabs={[
          {
            value: "incoming",
            label: "Permintaan Masuk",
            count: tabCounts.incoming,
          },
          {
            value: "outgoing",
            label: "Permintaan Terkirim",
            count: tabCounts.outgoing,
          },
        ]}
      />

      {/* Master-detail workspace */}
      <section
        aria-label="Daftar dan detail permintaan kolaborasi"
        className="overflow-hidden rounded-lg border border-[#E3E7E2] bg-white"
      >
        <div className="grid grid-cols-1 lg:h-[calc(100vh-19.5rem)] lg:min-h-[540px] lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
          {/* LEFT PANEL: Search, Status Filter Dropdown & Scrollable Request List */}
          <div
            className={`flex min-h-0 flex-col border-[#E3E7E2] lg:border-r ${
              mobileDetailOpen ? "hidden lg:flex" : "flex"
            }`}
          >
            {/* Left panel toolbar */}
            <div className="shrink-0 space-y-2.5 border-b border-[#E3E7E2] bg-[#F7F8F5]/60 p-3.5">
              <AdminSearchInput
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Cari judul, usaha, atau mitra..."
                ariaLabel="Cari permintaan kolaborasi"
                className="w-full"
              />
              <div className="flex items-center justify-between gap-2">
                <AdminFilterDropdown
                  label="Filter status pengajuan"
                  value={statusFilter}
                  onChange={handleStatusFilterChange}
                  options={COLLABORATION_STATUS_FILTER_OPTIONS}
                  className="w-full [&>select]:w-full"
                />
              </div>
            </div>

            {/* Scrollable list */}
            <div className="min-h-0 flex-1 overflow-y-auto">
              {loading ? (
                <div className="flex items-center justify-center gap-2 px-4 py-14 text-[13px] text-[#5C6B63]">
                  <Loader2
                    className="size-4 animate-spin text-[#123C30]"
                    aria-hidden="true"
                  />
                  <span>Memuat permintaan...</span>
                </div>
              ) : loadError ? (
                <div className="space-y-2.5 px-4 py-12 text-center">
                  <p className="text-[13px] text-red-700">{loadError}</p>
                  <button
                    type="button"
                    onClick={() => void loadData()}
                    className="inline-flex h-8 items-center rounded-md border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                  >
                    Coba lagi
                  </button>
                </div>
              ) : requests.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
                  <div className="flex size-10 items-center justify-center rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] text-[#5C6B63]">
                    <Handshake className="size-4" aria-hidden="true" />
                  </div>
                  <h2 className="mt-3 text-sm font-semibold text-[#172720]">
                    {searchQuery.trim() || statusFilter !== "Semua"
                      ? "Tidak ada pengajuan cocok"
                      : isIncomingTab
                        ? "Belum ada permintaan masuk"
                        : "Belum ada permintaan terkirim"}
                  </h2>
                  <p className="mt-1 max-w-[260px] text-xs leading-relaxed text-[#5C6B63]">
                    {searchQuery.trim() || statusFilter !== "Semua"
                      ? "Ubah kata kunci pencarian atau pilih filter status lain."
                      : isIncomingTab
                        ? "Pengajuan kemitraan yang dikirimkan kepada Anda akan muncul di sini."
                        : "Proposal kolaborasi yang Anda kirimkan akan tampil di sini."}
                  </p>
                </div>
              ) : (
                <ul
                  role="listbox"
                  aria-label="Daftar permintaan kolaborasi"
                  className="divide-y divide-[#E3E7E2]"
                >
                  {requests.map((req) => {
                    const isSelected = selectedRequest?.id === req.id;
                    const counterparty = getCounterpartyInfo(
                      req,
                      isIncomingTab,
                    );
                    const statusInfo = STATUS_META[req.status] ?? {
                      label: req.status,
                      tone: "neutral" as AdminStatusTone,
                    };

                    return (
                      <li key={req.id}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelectRequest(req)}
                          className={`flex w-full items-start gap-3 border-l-[3px] px-3.5 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#123C30] ${
                            isSelected
                              ? "border-l-[#123C30] bg-[#EDF4EE]/75"
                              : "border-l-transparent bg-white hover:bg-[#F7F8F5]"
                          }`}
                        >
                          <ConversationAvatar
                            name={counterparty.primaryName}
                            src={counterparty.avatarSrc}
                            contain={counterparty.isLogo}
                            className="mt-0.5 size-9"
                          />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="truncate text-[13px] font-semibold text-[#172720]">
                                {counterparty.primaryName}
                              </span>
                              <span className="shrink-0 text-[11px] tabular-nums text-[#5C6B63]">
                                {formatShortDateID(req.createdAt)}
                              </span>
                            </div>

                            <p className="truncate text-[13px] text-[#172720]">
                              {req.title}
                            </p>

                            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-0.5">
                              <span className="truncate text-xs text-[#5C6B63]">
                                {req.collaborationTypeLabel}
                              </span>
                              <AdminStatusIndicator
                                tone={statusInfo.tone}
                                label={statusInfo.label}
                                verifiedIcon={statusInfo.verifiedIcon}
                              />
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Left panel compact pagination footer */}
            {!loading && totalItems > 0 ? (
              <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#E3E7E2] bg-white px-3.5 py-2.5 text-xs text-[#5C6B63]">
                <span className="tabular-nums">
                  {numberFormatter.format(totalItems)} pengajuan
                </span>
                {totalPages > 1 ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Halaman sebelumnya"
                      className="inline-flex size-7 items-center justify-center rounded-md border border-[#E3E7E2] bg-white text-[#172720] transition-colors hover:bg-[#EDF4EE] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <ChevronLeft className="size-3.5" aria-hidden="true" />
                    </button>
                    <span className="px-1 text-[11px] font-medium tabular-nums text-[#172720]">
                      {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                      aria-label="Halaman berikutnya"
                      className="inline-flex size-7 items-center justify-center rounded-md border border-[#E3E7E2] bg-white text-[#172720] transition-colors hover:bg-[#EDF4EE] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* RIGHT PANEL: Selected Proposal Detail + Contextual Actions */}
          <div
            className={`flex min-h-0 flex-col bg-white ${
              mobileDetailOpen ? "flex" : "hidden lg:flex"
            }`}
          >
            {!selectedRequest ? (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
                <div className="flex size-10 items-center justify-center rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] text-[#5C6B63]">
                  <Handshake className="size-4" aria-hidden="true" />
                </div>
                <h2 className="mt-3 text-sm font-semibold text-[#172720]">
                  Pilih pengajuan untuk melihat detail
                </h2>
                <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#5C6B63]">
                  Klik salah satu permintaan kolaborasi pada daftar di sebelah
                  kiri untuk meninjau proposal dan mengambil tindakan.
                </p>
              </div>
            ) : (
              <>
                {/* Mobile back header */}
                <div className="flex shrink-0 items-center border-b border-[#E3E7E2] bg-[#F7F8F5]/60 px-4 py-2.5 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileDetailOpen(false)}
                    className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#123C30]"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    <span>Kembali ke daftar</span>
                  </button>
                </div>

                {/* Scrollable proposal detail content */}
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
                  {/* Proposal title & status row */}
                  <div className="border-b border-[#E3E7E2] pb-5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#5C6B63]">
                      {selectedStatus ? (
                        <AdminStatusIndicator
                          tone={selectedStatus.tone}
                          label={selectedStatus.label}
                          verifiedIcon={selectedStatus.verifiedIcon}
                        />
                      ) : null}
                      <span aria-hidden="true" className="text-[#C8D0C7]">
                        •
                      </span>
                      <span className="font-medium text-[#172720]">
                        {selectedRequest.collaborationTypeLabel}
                      </span>
                      <span aria-hidden="true" className="text-[#C8D0C7]">
                        •
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="size-3.5" aria-hidden="true" />
                        <span>
                          Diajukan {formatLongDateID(selectedRequest.createdAt)}
                        </span>
                      </span>
                    </div>

                    <h2 className="mt-2.5 text-lg font-semibold leading-snug tracking-tight text-[#172720]">
                      {selectedRequest.title}
                    </h2>
                  </div>

                  {/* Sender & Recipient metadata grid (no nested cards) */}
                  <div className="grid grid-cols-1 gap-5 border-b border-[#E3E7E2] py-5 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[#5C6B63]">
                        Pengirim
                      </p>
                      <div className="flex items-start gap-2.5">
                        {selectedRequest.senderRole === "mitra" ? (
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
                            {selectedRequest.senderName}
                          </p>
                          <p className="text-xs text-[#5C6B63]">
                            {selectedRequest.senderRole === "mitra"
                              ? selectedRequest.partnerCompanyName ||
                                "Mitra Bisnis"
                              : selectedRequest.businessName || "Pemilik UMKM"}
                            {selectedRequest.senderRole === "mitra" &&
                            selectedRequest.partnerType
                              ? ` · ${selectedRequest.partnerType}`
                              : ""}
                          </p>
                          {(selectedRequest.senderRole === "mitra"
                            ? selectedRequest.partnerLocation
                            : selectedRequest.businessLocation) ? (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#5C6B63]">
                              <MapPin
                                className="size-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span>
                                {selectedRequest.senderRole === "mitra"
                                  ? selectedRequest.partnerLocation
                                  : selectedRequest.businessLocation}
                              </span>
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[#5C6B63]">
                        {selectedRequest.receiverRole === "umkm"
                          ? "Bisnis Tujuan"
                          : "Organisasi Penerima"}
                      </p>
                      <div className="flex items-start gap-2.5">
                        {selectedRequest.receiverRole === "umkm" ? (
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
                            {selectedRequest.receiverRole === "umkm"
                              ? selectedRequest.businessName ||
                                selectedRequest.receiverName
                              : selectedRequest.partnerCompanyName ||
                                selectedRequest.receiverName}
                          </p>
                          <p className="text-xs text-[#5C6B63]">
                            Penerima: {selectedRequest.receiverName}
                            {selectedRequest.receiverRole === "umkm" &&
                            selectedRequest.businessCategory
                              ? ` · ${selectedRequest.businessCategory}`
                              : ""}
                          </p>
                          {selectedRequest.businessSlug ? (
                            <Link
                              href={ROUTES.business(
                                selectedRequest.businessSlug,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#123C30] hover:underline"
                            >
                              <span>
                                Lihat Profil{" "}
                                {selectedRequest.businessName || "Bisnis"}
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

                  {/* Introductory message */}
                  <div className="border-b border-[#E3E7E2] py-5">
                    <h3 className="text-[13px] font-semibold text-[#172720]">
                      Pesan Pengantar
                    </h3>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#172720]">
                      {selectedRequest.message}
                    </p>
                  </div>

                  {/* Detailed proposal */}
                  <div className="py-5">
                    <h3 className="text-[13px] font-semibold text-[#172720]">
                      Rincian Proposal
                    </h3>
                    {selectedRequest.proposalDetail?.trim() ? (
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[#172720]">
                        {selectedRequest.proposalDetail}
                      </p>
                    ) : (
                      <p className="mt-2 text-sm text-[#5C6B63]">
                        Tidak ada rincian proposal tambahan.
                      </p>
                    )}

                    {selectedRequest.respondedAt ? (
                      <p className="mt-4 text-xs tabular-nums text-[#5C6B63]">
                        Direspons pada{" "}
                        {formatLongDateID(selectedRequest.respondedAt)}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Contextual actions footer */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#E3E7E2] bg-[#F7F8F5]/75 px-5 py-3.5 sm:px-7">
                  <div>
                    {canMessageSelected ? (
                      <button
                        type="button"
                        disabled={isMessagingBusy || isActionBusy}
                        onClick={() =>
                          void handleMessageRequest(selectedRequest)
                        }
                        className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-sm font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] focus-visible:outline-2 focus-visible:outline-[#123C30] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isMessagingBusy ? (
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
                        <span>Kirim Pesan</span>
                      </button>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Incoming pending actions */}
                    {isIncomingTab && selectedRequest.status === "pending" ? (
                      <>
                        <button
                          type="button"
                          disabled={isActionBusy || isMessagingBusy}
                          onClick={() => openConfirm("reject", selectedRequest)}
                          className="inline-flex h-9 items-center rounded-lg border border-red-200 bg-white px-3.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Tolak
                        </button>
                        <button
                          type="button"
                          disabled={isActionBusy || isMessagingBusy}
                          onClick={() => openConfirm("accept", selectedRequest)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#123C30] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0D2E25] focus-visible:outline-2 focus-visible:outline-[#123C30] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {isActionBusy ? (
                            <Loader2
                              className="size-4 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <CheckCircle2
                              className="size-4"
                              aria-hidden="true"
                            />
                          )}
                          <span>Terima Pengajuan</span>
                        </button>
                      </>
                    ) : null}

                    {/* Outgoing pending action */}
                    {!isIncomingTab && selectedRequest.status === "pending" ? (
                      <button
                        type="button"
                        disabled={isActionBusy || isMessagingBusy}
                        onClick={() => openConfirm("withdraw", selectedRequest)}
                        className="inline-flex h-9 items-center rounded-lg border border-red-200 bg-white px-3.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isActionBusy ? "Memproses..." : "Tarik Pengajuan"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Confirmation Dialog for Accept / Reject / Withdraw */}
      <Dialog
        open={confirmState !== null}
        onOpenChange={(open) => {
          if (!open && !actionPendingId) {
            setConfirmState(null);
          }
        }}
      >
        <DialogContent className="w-[calc(100%-2rem)] max-w-md gap-0 overflow-hidden rounded-lg border border-[#E3E7E2] bg-white p-0 shadow-lg">
          {confirmState ? (
            <>
              <DialogHeader className="px-6 pb-4 pt-5 text-left">
                <DialogTitle className="text-base font-semibold text-[#172720]">
                  {confirmState.action === "accept"
                    ? "Terima pengajuan kolaborasi?"
                    : confirmState.action === "reject"
                      ? "Tolak pengajuan kolaborasi?"
                      : "Tarik pengajuan kolaborasi?"}
                </DialogTitle>
                <DialogDescription className="mt-1.5 text-sm leading-relaxed text-[#5C6B63]">
                  {confirmState.action === "accept"
                    ? `Anda akan menyetujui proposal "${confirmState.request.title}". Status pengajuan akan berubah menjadi Diterima dan jalur percakapan tetap tersinkronisasi di menu Pesan.`
                    : confirmState.action === "reject"
                      ? `Proposal "${confirmState.request.title}" akan ditandai sebagai Ditolak dan pengirim akan menerima pemberitahuan.`
                      : `Proposal "${confirmState.request.title}" akan dibatalkan dan statusnya berubah menjadi Ditarik.`}
                </DialogDescription>
              </DialogHeader>

              {confirmState.action === "reject" ? (
                <div className="px-6 pb-4">
                  <label
                    htmlFor="collab-reject-reason"
                    className="block text-xs font-medium text-[#172720]"
                  >
                    Alasan penolakan (opsional)
                  </label>
                  <textarea
                    id="collab-reject-reason"
                    rows={3}
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Contoh: Belum sesuai dengan fokus kemitraan saat ini."
                    className="mt-1.5 w-full rounded-lg border border-[#E3E7E2] bg-white px-3 py-2 text-sm text-[#172720] placeholder:text-[#5C6B63] focus:border-[#123C30] focus:outline-none"
                  />
                </div>
              ) : null}

              <div className="flex items-center justify-end gap-2 border-t border-[#E3E7E2] bg-[#F7F8F5] px-6 py-3.5">
                <button
                  type="button"
                  disabled={Boolean(actionPendingId)}
                  onClick={() => setConfirmState(null)}
                  className="inline-flex h-9 items-center rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-sm font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={Boolean(actionPendingId)}
                  onClick={() => void executeConfirmedAction()}
                  className={`inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium text-white transition-colors disabled:opacity-50 ${
                    confirmState.action === "accept"
                      ? "bg-[#123C30] hover:bg-[#0D2E25]"
                      : "bg-red-600 hover:bg-red-700"
                  }`}
                >
                  {actionPendingId
                    ? "Memproses..."
                    : confirmState.action === "accept"
                      ? "Ya, Terima Pengajuan"
                      : confirmState.action === "reject"
                        ? "Ya, Tolak"
                        : "Ya, Tarik Pengajuan"}
                </button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
