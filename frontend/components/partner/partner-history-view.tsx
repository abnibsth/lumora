"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ChevronDown,
  History,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";
import {
  AdminDataTable,
  AdminEmptyState,
  AdminFilterDropdown,
  AdminPagination,
  AdminSearchInput,
  AdminStatusIndicator,
  AdminTableToolbar,
  AdminTabs,
  type AdminFilterOption,
  type AdminStatusTone,
  type AdminTabItem,
} from "@/components/admin";
import { ConversationAvatar } from "@/components/messaging/messaging-helpers";
import {
  cancelPartnershipApi,
  completePartnershipApi,
  ensureCollaborationConversationApi,
  fetchCollaborationHistory,
  fetchCollaborationHistoryDetail,
  fetchCollaborationHistoryStats,
  fetchInboxConversations,
  startPartnershipApi,
} from "@/lib/api";
import { resolveBusinessCover } from "@/lib/business";
import type {
  CollaborationHistoryDetail,
  CollaborationHistoryStats,
  CollaborationRequest,
} from "@/types/collaboration";
import {
  MASTER_TAXONOMY_LIST,
  MASTER_TAXONOMY_REGISTRY,
} from "@/types/partner";
import type { User } from "@/types/user";
import {
  HISTORY_STATUS_META,
  PartnershipDetailDrawer,
  type LifecycleAction,
} from "./partner-history-drawer";

export type HistoryStatusFilter =
  | "Semua"
  | "pending"
  | "accepted"
  | "in_progress"
  | "completed"
  | "rejected"
  | "cancelled";

export type HistorySortKey =
  | "updated_desc"
  | "updated_asc"
  | "created_desc"
  | "created_asc";

const PAGE_SIZE = 10;

export const PARTNERSHIP_TYPE_FILTER_OPTIONS: AdminFilterOption[] = [
  { value: "Semua", label: "Semua jenis kemitraan" },
  ...MASTER_TAXONOMY_LIST.map((id) => ({
    value: id,
    label: MASTER_TAXONOMY_REGISTRY[id].partnerSeekLabel,
  })),
];

export function buildHistoryStatusTabs(
  stats: CollaborationHistoryStats,
): AdminTabItem<HistoryStatusFilter>[] {
  return [
    { value: "Semua", label: "Semua", count: stats.total },
    { value: "pending", label: "Menunggu", count: stats.pending },
    { value: "accepted", label: "Disetujui", count: stats.accepted },
    { value: "in_progress", label: "Berlangsung", count: stats.inProgress },
    { value: "completed", label: "Selesai", count: stats.completed },
    { value: "rejected", label: "Ditolak", count: stats.rejected },
    { value: "cancelled", label: "Dibatalkan", count: stats.cancelled },
  ];
}

export function getHistoryCounterparty(
  item: CollaborationRequest,
  currentUserId: string,
) {
  const isSender = item.senderUserId === currentUserId;
  const counterpartyRole = isSender ? item.receiverRole : item.senderRole;
  const counterpartyPerson = isSender ? item.receiverName : item.senderName;

  if (counterpartyRole === "umkm") {
    const primaryName = item.businessName || counterpartyPerson;
    const avatarSrc = item.businessSlug
      ? resolveBusinessCover(
          item.businessSlug,
          item.businessCoverImage,
          item.businessName,
        )
      : item.businessCoverImage || undefined;
    return {
      primaryName,
      personName: counterpartyPerson,
      role: counterpartyRole,
      avatarSrc,
      isLogo: false,
    };
  }

  return {
    primaryName: item.partnerCompanyName || counterpartyPerson,
    personName: counterpartyPerson,
    role: counterpartyRole,
    avatarSrc: item.partnerLogo || undefined,
    isLogo: Boolean(item.partnerLogo),
  };
}

export function filterAndSortHistoryItems(
  items: CollaborationRequest[],
  options: {
    statusFilter: HistoryStatusFilter;
    partnershipType: string;
    sort: HistorySortKey;
  },
): CollaborationRequest[] {
  const { statusFilter, partnershipType, sort } = options;

  const filtered = items.filter((item) => {
    if (statusFilter === "cancelled") {
      if (item.status !== "cancelled" && item.status !== "withdrawn") {
        return false;
      }
    } else if (statusFilter !== "Semua" && item.status !== statusFilter) {
      return false;
    }

    if (
      partnershipType !== "Semua" &&
      item.collaborationType !== partnershipType
    ) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const aCreated = new Date(a.createdAt).getTime() || 0;
    const bCreated = new Date(b.createdAt).getTime() || 0;
    const aUpdated = new Date(a.updatedAt || a.createdAt).getTime() || 0;
    const bUpdated = new Date(b.updatedAt || b.createdAt).getTime() || 0;

    switch (sort) {
      case "updated_asc":
        return aUpdated - bUpdated;
      case "created_desc":
        return bCreated - aCreated;
      case "created_asc":
        return aCreated - bCreated;
      case "updated_desc":
      default:
        return bUpdated - aUpdated || bCreated - aCreated;
    }
  });

  return sorted;
}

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

function formatISODateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateRangeTriggerLabel(
  startDate: string,
  endDate: string,
): string {
  if (!startDate && !endDate) return "Rentang tanggal";
  const formatPart = (val: string) => {
    const d = new Date(`${val}T00:00:00`);
    if (Number.isNaN(d.getTime())) return val;
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };
  if (startDate && endDate) {
    return `${formatPart(startDate)} – ${formatPart(endDate)}`;
  }
  if (startDate) return `Mulai ${formatPart(startDate)}`;
  return `Hingga ${formatPart(endDate)}`;
}

function HistoryDateRangePicker({
  startDate,
  endDate,
  onApply,
}: {
  startDate: string;
  endDate: string;
  onApply: (nextStart: string, nextEnd: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(startDate);
  const [draftEnd, setDraftEnd] = useState(endDate);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftStart(startDate);
    setDraftEnd(endDate);
  }, [startDate, endDate]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const hasRange = Boolean(startDate || endDate);

  function applyPreset(days: number | null) {
    if (days === null) {
      setDraftStart("");
      setDraftEnd("");
      onApply("", "");
      setOpen(false);
      return;
    }
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    const s = formatISODateInput(start);
    const e = formatISODateInput(end);
    setDraftStart(s);
    setDraftEnd(e);
    onApply(s, e);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Pilih rentang tanggal pengajuan"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex h-9 items-center gap-2 rounded-lg border bg-white px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#123C30] ${
          hasRange
            ? "border-[#123C30]/40 text-[#172720]"
            : "border-[#E3E7E2] text-[#5C6B63] hover:border-[#C8D0C7] hover:text-[#172720]"
        }`}
      >
        <Calendar
          className={`size-4 shrink-0 ${hasRange ? "text-[#123C30]" : "text-[#5C6B63]"}`}
          aria-hidden="true"
        />
        <span className="max-w-[210px] truncate tabular-nums">
          {formatDateRangeTriggerLabel(startDate, endDate)}
        </span>
        <ChevronDown
          className="size-3.5 shrink-0 text-[#5C6B63]"
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Filter rentang tanggal"
          className="absolute left-0 top-full z-30 mt-1.5 w-[296px] rounded-lg border border-[#E3E7E2] bg-white p-3.5 shadow-lg sm:left-auto sm:right-0"
        >
          <div className="space-y-3">
            <div>
              <p className="text-xs font-medium text-[#5C6B63]">Pintasan</p>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {[
                  { label: "7 hari terakhir", days: 7 },
                  { label: "30 hari terakhir", days: 30 },
                  { label: "90 hari terakhir", days: 90 },
                  { label: "Semua tanggal", days: null },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset.days)}
                    className="h-8 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-left text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-[#E3E7E2] pt-3">
              <div>
                <label
                  htmlFor="history-date-start"
                  className="block text-[11px] font-medium text-[#5C6B63]"
                >
                  Dari tanggal
                </label>
                <input
                  id="history-date-start"
                  type="date"
                  value={draftStart}
                  max={draftEnd || undefined}
                  onChange={(e) => setDraftStart(e.target.value)}
                  className="mt-1 h-8 w-full rounded-md border border-[#E3E7E2] bg-white px-2 text-xs tabular-nums text-[#172720] focus:border-[#123C30] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="history-date-end"
                  className="block text-[11px] font-medium text-[#5C6B63]"
                >
                  Sampai tanggal
                </label>
                <input
                  id="history-date-end"
                  type="date"
                  value={draftEnd}
                  min={draftStart || undefined}
                  onChange={(e) => setDraftEnd(e.target.value)}
                  className="mt-1 h-8 w-full rounded-md border border-[#E3E7E2] bg-white px-2 text-xs tabular-nums text-[#172720] focus:border-[#123C30] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#E3E7E2] pt-2.5">
              <button
                type="button"
                onClick={() => {
                  setDraftStart("");
                  setDraftEnd("");
                  onApply("", "");
                  setOpen(false);
                }}
                className="text-xs font-medium text-[#5C6B63] hover:text-[#172720]"
              >
                Hapus
              </button>
              <button
                type="button"
                onClick={() => {
                  onApply(draftStart, draftEnd);
                  setOpen(false);
                }}
                className="inline-flex h-8 items-center rounded-md bg-[#123C30] px-3 text-xs font-medium text-white transition-colors hover:bg-[#0D2E25]"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function PartnerHistoryView({
  user,
  onNavigateToInbox,
  onOpenDirectMessage,
  onNavigateToRequests,
  onStatusChanged,
}: {
  user: User;
  onNavigateToInbox: (conversationId?: string) => void;
  onOpenDirectMessage?: (businessSlug: string) => void;
  onNavigateToRequests?: () => void;
  onStatusChanged?: () => void;
}) {
  const [statusFilter, setStatusFilter] =
    useState<HistoryStatusFilter>("Semua");
  const [partnershipType, setPartnershipType] = useState<string>("Semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sort, setSort] = useState<HistorySortKey>("updated_desc");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<CollaborationRequest[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [stats, setStats] = useState<CollaborationHistoryStats>({
    total: 0,
    pending: 0,
    accepted: 0,
    inProgress: 0,
    completed: 0,
    rejected: 0,
    cancelled: 0,
  });

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedRow, setSelectedRow] = useState<CollaborationRequest | null>(
    null,
  );
  const [selectedDetail, setSelectedDetail] =
    useState<CollaborationHistoryDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [messagingPending, setMessagingPending] = useState(false);

  const [, startTransition] = useTransition();

  const needsClientRefinement =
    statusFilter === "cancelled" ||
    partnershipType !== "Semua" ||
    sort !== "updated_desc";

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [statsRes, listRes] = await Promise.all([
        fetchCollaborationHistoryStats(),
        fetchCollaborationHistory({
          status:
            statusFilter !== "Semua" && statusFilter !== "cancelled"
              ? statusFilter
              : undefined,
          q: searchQuery.trim() || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          page: needsClientRefinement ? 1 : page,
          limit: needsClientRefinement ? 50 : PAGE_SIZE,
        }),
      ]);

      if (statsRes.ok && statsRes.stats) {
        setStats(statsRes.stats);
      }

      if (listRes.ok && listRes.data) {
        if (needsClientRefinement) {
          const refined = filterAndSortHistoryItems(listRes.data.items, {
            statusFilter,
            partnershipType,
            sort,
          });
          setTotalItems(refined.length);
          const safeTotalPages = Math.max(
            1,
            Math.ceil(refined.length / PAGE_SIZE),
          );
          const effectivePage = Math.min(page, safeTotalPages);
          const offset = (effectivePage - 1) * PAGE_SIZE;
          setRows(refined.slice(offset, offset + PAGE_SIZE));
          if (effectivePage !== page) {
            setPage(effectivePage);
          }
        } else {
          setRows(listRes.data.items);
          setTotalItems(listRes.data.total);
        }
      } else {
        setLoadError(listRes.error || "Gagal memuat riwayat kemitraan.");
      }
    } catch {
      setLoadError("Gagal terhubung ke server untuk memuat riwayat kemitraan.");
    } finally {
      setLoading(false);
    }
  }, [
    statusFilter,
    partnershipType,
    searchQuery,
    startDate,
    endDate,
    sort,
    page,
    needsClientRefinement,
  ]);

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

  const loadDetailById = useCallback(async (id: string) => {
    setLoadingDetail(true);
    setDetailError(null);
    const res = await fetchCollaborationHistoryDetail(id);
    setLoadingDetail(false);
    if (res.ok && res.detail) {
      setSelectedDetail(res.detail);
    } else {
      setDetailError(res.error || "Gagal memuat detail timeline kemitraan.");
    }
  }, []);

  function openDrawer(item: CollaborationRequest) {
    setSelectedRow(item);
    setSelectedDetail(null);
    setDetailError(null);
    setDrawerOpen(true);
    void loadDetailById(item.id);
  }

  async function handleLifecycleAction(
    action: LifecycleAction,
    requestId: string,
    note?: string,
  ) {
    setActionLoading(true);
    setFeedback(null);

    const res =
      action === "start"
        ? await startPartnershipApi(requestId)
        : action === "complete"
          ? await completePartnershipApi(requestId, note)
          : await cancelPartnershipApi(requestId, note);

    setActionLoading(false);

    if (!res.ok) {
      setFeedback({
        type: "error",
        message:
          res.error ||
          (action === "start"
            ? "Gagal memulai kemitraan."
            : action === "complete"
              ? "Gagal menyelesaikan kemitraan."
              : "Gagal membatalkan kemitraan."),
      });
      return;
    }

    setFeedback({
      type: "success",
      message:
        action === "start"
          ? "Status kemitraan diperbarui menjadi Berlangsung."
          : action === "complete"
            ? "Kemitraan telah ditandai sebagai Selesai."
            : "Kemitraan telah dibatalkan.",
    });

    onStatusChanged?.();
    await Promise.all([loadDetailById(requestId), loadData()]);
  }

  async function handleOpenConversation(req: CollaborationRequest) {
    setFeedback(null);

    if (req.conversationId) {
      setDrawerOpen(false);
      onNavigateToInbox(req.conversationId);
      return;
    }

    if (user.role === "mitra" && req.businessSlug && onOpenDirectMessage) {
      setDrawerOpen(false);
      onOpenDirectMessage(req.businessSlug);
      return;
    }

    setMessagingPending(true);
    try {
      const convRes = await fetchInboxConversations();
      if (convRes.ok && convRes.conversations) {
        const otherUserId =
          req.senderUserId === user.id ? req.receiverUserId : req.senderUserId;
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
          setMessagingPending(false);
          setDrawerOpen(false);
          onNavigateToInbox(matched.id);
          return;
        }
      }

      const ensured = await ensureCollaborationConversationApi(req.id);
      setMessagingPending(false);
      if (ensured.ok && ensured.conversationId) {
        setDrawerOpen(false);
        onStatusChanged?.();
        onNavigateToInbox(ensured.conversationId);
        return;
      }

      setFeedback({
        type: "error",
        message:
          ensured.status === 404
            ? "Percakapan langsung sebelum persetujuan memerlukan pembaruan backend terbaru."
            : ensured.error || "Gagal membuka percakapan untuk kemitraan ini.",
      });
    } catch {
      setMessagingPending(false);
      setFeedback({
        type: "error",
        message: "Gagal membuka percakapan. Silakan coba lagi.",
      });
    }
  }

  const statusTabs = useMemo(() => buildHistoryStatusTabs(stats), [stats]);

  const mobileStatusOptions: AdminFilterOption[] = useMemo(
    () =>
      statusTabs.map((t) => ({
        value: t.value,
        label:
          typeof t.count === "number" ? `${t.label} (${t.count})` : t.label,
      })),
    [statusTabs],
  );

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      partnershipType !== "Semua" ||
      startDate ||
      endDate ||
      statusFilter !== "Semua",
  );

  function resetAllFilters() {
    setStatusFilter("Semua");
    setPartnershipType("Semua");
    setSearchQuery("");
    setStartDate("");
    setEndDate("");
    setSort("updated_desc");
    setPage(1);
  }

  function toggleDateSort(column: "created" | "updated") {
    setPage(1);
    setSort((prev) => {
      if (column === "created") {
        return prev === "created_desc" ? "created_asc" : "created_desc";
      }
      return prev === "updated_desc" ? "updated_asc" : "updated_desc";
    });
  }

  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));

  return (
    <div className="w-full space-y-5 pb-8">
      {/* Simple unboxed page header */}
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-[#172720]">
          Riwayat Kemitraan
        </h1>
        <p className="text-sm text-[#5C6B63]">
          Pantau status dan perkembangan kerja sama bisnis Anda.
        </p>
      </header>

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

      {/* Underline status tabs (desktop/tablet) + compact dropdown (mobile) */}
      <div className="hidden sm:block">
        <AdminTabs<HistoryStatusFilter>
          ariaLabel="Filter status riwayat kemitraan"
          value={statusFilter}
          onChange={(next) => {
            setStatusFilter(next);
            setPage(1);
          }}
          tabs={statusTabs}
        />
      </div>
      <div className="sm:hidden">
        <AdminFilterDropdown
          label="Filter status kemitraan"
          value={statusFilter}
          onChange={(next) => {
            setStatusFilter(next as HistoryStatusFilter);
            setPage(1);
          }}
          options={mobileStatusOptions}
          className="w-full [&>select]:w-full"
        />
      </div>

      {/* Compact filter toolbar */}
      <AdminTableToolbar
        actions={
          hasActiveFilters ? (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3 text-[13px] font-medium text-[#5C6B63] transition-colors hover:bg-[#EDF4EE] hover:text-[#172720]"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Reset filter</span>
            </button>
          ) : null
        }
      >
        <AdminSearchInput
          value={searchQuery}
          onChange={(val) => {
            setSearchQuery(val);
            setPage(1);
          }}
          placeholder="Cari nama bisnis atau judul proposal..."
          ariaLabel="Cari riwayat kemitraan"
          className="w-full sm:w-72 lg:w-80"
        />

        <AdminFilterDropdown
          label="Filter jenis kemitraan"
          value={partnershipType}
          onChange={(val) => {
            setPartnershipType(val);
            setPage(1);
          }}
          options={PARTNERSHIP_TYPE_FILTER_OPTIONS}
        />

        <HistoryDateRangePicker
          startDate={startDate}
          endDate={endDate}
          onApply={(nextStart, nextEnd) => {
            setStartDate(nextStart);
            setEndDate(nextEnd);
            setPage(1);
          }}
        />
      </AdminTableToolbar>

      {/* Professional Data Table */}
      <AdminDataTable
        error={loadError}
        onRetry={() => void loadData()}
        footer={
          <AdminPagination
            page={page}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={PAGE_SIZE}
            currentCount={rows.length}
            itemLabel="riwayat kemitraan"
            loading={loading}
            onPageChange={setPage}
          />
        }
      >
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-[#5C6B63]">
            <Loader2
              className="size-4 animate-spin text-[#123C30]"
              aria-hidden="true"
            />
            <span>Memuat riwayat kemitraan...</span>
          </div>
        ) : rows.length === 0 ? (
          <AdminEmptyState
            icon={History}
            title={
              hasActiveFilters
                ? "Tidak ada riwayat kemitraan cocok"
                : "Belum ada riwayat kemitraan"
            }
            description={
              hasActiveFilters
                ? "Ubah kata kunci pencarian, jenis kemitraan, status, atau rentang tanggal untuk melihat catatan lain."
                : "Catatan pengajuan, status pelaksanaan, dan histori kerja sama bisnis Anda akan tampil di sini."
            }
            action={
              hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-sm font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                >
                  Reset filter
                </button>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {onNavigateToRequests ? (
                    <button
                      type="button"
                      onClick={onNavigateToRequests}
                      className="inline-flex h-9 items-center rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-sm font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                    >
                      Lihat Permintaan Kolaborasi
                    </button>
                  ) : null}
                  {user.role === "mitra" ? (
                    <Link
                      href="/dashboard?view=explore"
                      className="inline-flex h-9 items-center rounded-lg bg-[#123C30] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0D2E25]"
                    >
                      Jelajahi UMKM
                    </Link>
                  ) : null}
                </div>
              )
            }
          />
        ) : (
          <table className="w-full min-w-[780px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E3E7E2] bg-[#F7F8F5]/75 text-xs font-medium text-[#5C6B63]">
                <th scope="col" className="py-3 pl-5 pr-4 font-medium">
                  Bisnis &amp; Proposal
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Jenis Kemitraan
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleDateSort("created")}
                    className="inline-flex items-center gap-1 font-medium text-[#5C6B63] transition-colors hover:text-[#172720]"
                  >
                    <span>Diajukan</span>
                    {sort === "created_desc" ? (
                      <ArrowDown className="size-3.5 text-[#123C30]" aria-hidden="true" />
                    ) : sort === "created_asc" ? (
                      <ArrowUp className="size-3.5 text-[#123C30]" aria-hidden="true" />
                    ) : (
                      <ArrowUpDown className="size-3.5 opacity-60" aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  <button
                    type="button"
                    onClick={() => toggleDateSort("updated")}
                    className="inline-flex items-center gap-1 font-medium text-[#5C6B63] transition-colors hover:text-[#172720]"
                  >
                    <span>Diperbarui</span>
                    {sort === "updated_desc" ? (
                      <ArrowDown className="size-3.5 text-[#123C30]" aria-hidden="true" />
                    ) : sort === "updated_asc" ? (
                      <ArrowUp className="size-3.5 text-[#123C30]" aria-hidden="true" />
                    ) : (
                      <ArrowUpDown className="size-3.5 opacity-60" aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th
                  scope="col"
                  className="py-3 pl-4 pr-5 text-right font-medium"
                >
                  Aksi
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-[#E3E7E2] bg-white text-sm">
              {rows.map((item) => {
                const counterparty = getHistoryCounterparty(item, user.id);
                const statusInfo = HISTORY_STATUS_META[item.status] ?? {
                  label: item.status,
                  tone: "neutral" as AdminStatusTone,
                };
                const isSelected =
                  drawerOpen && selectedRow?.id === item.id;

                return (
                  <tr
                    key={item.id}
                    tabIndex={0}
                    onClick={() => openDrawer(item)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openDrawer(item);
                      }
                    }}
                    className={`cursor-pointer transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#123C30] ${
                      isSelected
                        ? "bg-[#EDF4EE]/60"
                        : "hover:bg-[#F7F8F5]/80"
                    }`}
                  >
                    <td className="py-3.5 pl-5 pr-4">
                      <div className="flex items-center gap-3">
                        <ConversationAvatar
                          name={counterparty.primaryName}
                          src={counterparty.avatarSrc}
                          contain={counterparty.isLogo}
                          className="size-9"
                        />
                        <div className="min-w-0 max-w-[320px]">
                          <p className="truncate text-sm font-medium text-[#172720]">
                            {counterparty.primaryName}
                          </p>
                          <p className="truncate text-xs text-[#5C6B63]">
                            {item.title}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-sm text-[#172720]">
                      <span className="block max-w-[200px] truncate">
                        {item.collaborationTypeLabel}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5">
                      <AdminStatusIndicator
                        tone={statusInfo.tone}
                        label={statusInfo.label}
                        verifiedIcon={statusInfo.verifiedIcon}
                      />
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 text-[13px] tabular-nums text-[#5C6B63]">
                      {formatShortDateID(item.createdAt)}
                    </td>

                    <td className="whitespace-nowrap px-4 py-3.5 text-[13px] tabular-nums text-[#5C6B63]">
                      {formatShortDateID(item.updatedAt || item.createdAt)}
                    </td>

                    <td
                      className="whitespace-nowrap py-3.5 pl-4 pr-5 text-right"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openDrawer(item)}
                        className="inline-flex h-8 items-center rounded-md border border-[#E3E7E2] bg-white px-3 text-[13px] font-medium text-[#172720] transition-colors hover:border-[#C8D0C7] hover:bg-[#EDF4EE] hover:text-[#123C30]"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </AdminDataTable>

      {/* Right-Side Partnership Detail Drawer */}
      <PartnershipDetailDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        loading={loadingDetail}
        error={detailError}
        detail={selectedDetail}
        fallbackRequest={selectedRow}
        actionPending={actionLoading}
        messagingPending={messagingPending}
        onRetry={() => {
          if (selectedRow) void loadDetailById(selectedRow.id);
        }}
        onOpenConversation={(req) => void handleOpenConversation(req)}
        onNavigateToRequests={onNavigateToRequests}
        onLifecycleAction={handleLifecycleAction}
      />
    </div>
  );
}
