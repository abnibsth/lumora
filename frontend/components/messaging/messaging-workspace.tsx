"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Ban,
  Check,
  CheckCheck,
  Compass,
  Flag,
  Handshake,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CollaborationModal } from "@/components/collaboration/collaboration-modal";
import {
  blockConversationApi,
  fetchConversationMessages,
  fetchInboxConversations,
  lookupDirectConversationApi,
  sendDirectFirstMessageApi,
  sendMessageApi,
  unblockConversationApi,
} from "@/lib/api";
import { resolveBusinessCover } from "@/lib/business";
import { ROUTES } from "@/lib/constants";
import type {
  Conversation,
  DirectTargetBusiness,
  Message,
} from "@/types/collaboration";
import type { User } from "@/types/user";
import styles from "@/components/dashboard/workspace.module.css";
import {
  CollaborationEventCard,
  ConversationAvatar,
  formatConversationTime,
  formatDateSeparator,
  formatMessageTime,
  isDifferentDay,
  ProposalDetailDialog,
  ReportConversationDialog,
} from "./messaging-helpers";

interface PendingMessage {
  clientMessageId: string;
  content: string;
  createdAt: string;
  status: "sending" | "failed";
  error?: string;
}

function createClientMessageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function conversationDisplayTitle(conv: Conversation, viewerRole: User["role"]): string {
  if (viewerRole === "mitra") {
    return conv.businessName || conv.otherParticipantName;
  }
  return conv.partnerCompanyName || conv.otherParticipantName;
}

function conversationSubtitle(conv: Conversation, viewerRole: User["role"]): string {
  if (viewerRole === "mitra") {
    const parts = [conv.businessCategory, conv.businessLocation].filter(Boolean);
    return parts.join(" · ") || conv.otherParticipantName;
  }
  if (conv.businessName) {
    return `Terkait ${conv.businessName}`;
  }
  return conv.partnerType || "Mitra Bisnis";
}

function conversationAvatarSrc(conv: Conversation, viewerRole: User["role"]): string | undefined {
  if (viewerRole === "mitra") {
    if (conv.businessLogo) return conv.businessLogo;
    return resolveBusinessCover(conv.businessSlug, conv.businessCoverImage, conv.businessName);
  }
  return conv.otherParticipantAvatar || undefined;
}

export function MessagingWorkspace({
  user,
  initialConversationId,
  initialBusinessSlug,
  onExplore,
  onNavigateRequests,
  onNavigateHistory,
  onUnreadChange,
}: {
  user: User;
  initialConversationId?: string;
  initialBusinessSlug?: string;
  onExplore?: () => void;
  onNavigateRequests?: () => void;
  onNavigateHistory?: () => void;
  onUnreadChange?: (unreadConversations: number) => void;
}) {
  const isMitra = user.role === "mitra";
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [convsError, setConvsError] = useState<string | null>(null);
  const [selectedConvId, setSelectedConvId] = useState<string | null>(
    initialConversationId || null,
  );
  const [draftTarget, setDraftTarget] = useState<DirectTargetBusiness | null>(null);
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [pendingMessages, setPendingMessages] = useState<PendingMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [msgsError, setMsgsError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [oldestCursor, setOldestCursor] = useState<string>("");

  const [searchQuery, setSearchQuery] = useState("");
  const [inputContent, setInputContent] = useState("");
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [blocking, setBlocking] = useState(false);

  const [collabModalOpen, setCollabModalOpen] = useState(false);
  const [detailProposalId, setDetailProposalId] = useState<string | null>(null);
  const [reportConvId, setReportConvId] = useState<string | null>(null);

  // Mobile view switch: true shows chat pane on < md
  const [mobileChatOpen, setMobileChatOpen] = useState<boolean>(
    Boolean(initialConversationId || initialBusinessSlug),
  );

  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const shouldStickToBottomRef = useRef(true);
  const selectedConvIdRef = useRef<string | null>(selectedConvId);
  useEffect(() => {
    selectedConvIdRef.current = selectedConvId;
  }, [selectedConvId]);

  const notifyUnread = useCallback(
    (list: Conversation[]) => {
      if (!onUnreadChange) return;
      const unreadConvCount = list.filter((c) => c.unreadCount > 0).length;
      onUnreadChange(unreadConvCount);
    },
    [onUnreadChange],
  );

  const loadConversations = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoadingConvs(true);
        setConvsError(null);
      }
      const res = await fetchInboxConversations();
      if (!silent) setLoadingConvs(false);
      if (res.ok && res.conversations) {
        setConversations(res.conversations);
        notifyUnread(res.conversations);
        if (
          !selectedConvIdRef.current &&
          !initialBusinessSlug &&
          res.conversations.length > 0
        ) {
          setSelectedConvId(res.conversations[0].id);
        }
      } else if (!silent) {
        setConvsError(res.error || "Gagal memuat daftar percakapan.");
      }
    },
    [initialBusinessSlug, notifyUnread],
  );

  const loadMessages = useCallback(
    async (convId: string, options?: { silent?: boolean }) => {
      const silent = Boolean(options?.silent);
      if (!silent) {
        setLoadingMsgs(true);
        setMsgsError(null);
      }
      const markRead =
        typeof document === "undefined" || document.visibilityState === "visible";
      const res = await fetchConversationMessages(convId, {
        limit: 40,
        markRead,
      });
      if (!silent) setLoadingMsgs(false);
      if (res.ok && res.data) {
        setMessages((prev) => {
          // Preserve already-loaded older history when polling silently
          if (silent && prev.length > 0) {
            const incomingMap = new Map(res.data!.items.map((m) => [m.id, m]));
            const mergedOlder = prev.filter((m) => !incomingMap.has(m.id));
            return [...mergedOlder, ...res.data!.items];
          }
          return res.data!.items;
        });
        if (!silent) {
          setHasMore(Boolean(res.data.hasMore));
          setOldestCursor(res.data.oldestCursor || "");
        }
        if (res.data.conversation) {
          const updatedConv = res.data.conversation;
          setConversations((prev) => {
            const exists = prev.some((c) => c.id === updatedConv.id);
            const next = exists
              ? prev.map((c) => (c.id === updatedConv.id ? updatedConv : c))
              : [updatedConv, ...prev];
            notifyUnread(next);
            return next;
          });
        }
      } else if (!silent) {
        setMsgsError(res.error || "Gagal memuat riwayat pesan.");
      }
    },
    [notifyUnread],
  );

  const loadOlderMessages = useCallback(async () => {
    if (!selectedConvId || !hasMore || !oldestCursor || loadingOlder) return;
    setLoadingOlder(true);
    const el = messagesContainerRef.current;
    const prevScrollHeight = el?.scrollHeight || 0;

    const res = await fetchConversationMessages(selectedConvId, {
      before: oldestCursor,
      limit: 40,
      markRead: false,
    });
    setLoadingOlder(false);

    if (res.ok && res.data) {
      shouldStickToBottomRef.current = false;
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const older = res.data!.items.filter((m) => !existingIds.has(m.id));
        return [...older, ...prev];
      });
      setHasMore(Boolean(res.data.hasMore));
      setOldestCursor(res.data.oldestCursor || "");

      requestAnimationFrame(() => {
        if (el) {
          const diff = el.scrollHeight - prevScrollHeight;
          el.scrollTop = Math.max(0, diff);
        }
      });
    }
  }, [hasMore, loadingOlder, oldestCursor, selectedConvId]);

  // Initial load of conversations
  useEffect(() => {
    void loadConversations(false);
  }, [loadConversations]);

  // React to external conversation selection (e.g., notification click or deep link)
  useEffect(() => {
    if (initialConversationId) {
      setDraftTarget(null);
      setDraftError(null);
      setSelectedConvId(initialConversationId);
      setMobileChatOpen(true);
    }
  }, [initialConversationId]);

  // Resolve direct messaging lookup when arriving from `/business/[slug]` -> Kirim Pesan
  useEffect(() => {
    if (!initialBusinessSlug || !isMitra) return;
    let active = true;
    setDraftLoading(true);
    setDraftError(null);
    setMobileChatOpen(true);

    lookupDirectConversationApi({ businessSlug: initialBusinessSlug }).then((res) => {
      if (!active) return;
      setDraftLoading(false);
      if (!res.ok || !res.data) {
        setDraftError(res.error || "Gagal membuka percakapan dengan bisnis ini.");
        return;
      }
      if (res.data.conversation) {
        const existing = res.data.conversation;
        setDraftTarget(null);
        setSelectedConvId(existing.id);
        setConversations((prev) =>
          prev.some((c) => c.id === existing.id) ? prev : [existing, ...prev],
        );
      } else {
        setSelectedConvId(null);
        setMessages([]);
        setPendingMessages([]);
        setDraftTarget(res.data.business);
      }
    });

    return () => {
      active = false;
    };
  }, [initialBusinessSlug, isMitra]);

  // Load messages whenever selected conversation changes
  useEffect(() => {
    if (!selectedConvId) {
      setMessages([]);
      setPendingMessages([]);
      setHasMore(false);
      setOldestCursor("");
      return;
    }
    shouldStickToBottomRef.current = true;
    setPendingMessages([]);
    setActionError(null);
    void loadMessages(selectedConvId, { silent: false });
  }, [selectedConvId, loadMessages]);

  // Lightweight visibility-aware polling (5s) for real-time sync without extra infrastructure
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      void loadConversations(true);
      if (selectedConvIdRef.current) {
        void loadMessages(selectedConvIdRef.current, { silent: true });
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [loadConversations, loadMessages]);

  // Auto-scroll to bottom when new messages arrive and user is near bottom
  useEffect(() => {
    if (shouldStickToBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, pendingMessages.length]);

  const selectedConv = useMemo(
    () => conversations.find((c) => c.id === selectedConvId) || null,
    [conversations, selectedConvId],
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => {
      return (
        conversationDisplayTitle(c, user.role).toLowerCase().includes(q) ||
        conversationSubtitle(c, user.role).toLowerCase().includes(q) ||
        c.otherParticipantName.toLowerCase().includes(q) ||
        (c.lastMessage?.content || "").toLowerCase().includes(q)
      );
    });
  }, [conversations, searchQuery, user.role]);

  const isBlocked = Boolean(selectedConv?.blockedByUserId);
  const blockedByMe = selectedConv?.blockedByUserId === user.id;

  async function transmitMessage(content: string, clientMessageId: string) {
    setSending(true);
    setActionError(null);
    shouldStickToBottomRef.current = true;

    // Case 1: New direct conversation — persist conversation + first message atomically
    if (!selectedConvId && draftTarget) {
      const res = await sendDirectFirstMessageApi({
        businessId: draftTarget.id,
        businessSlug: draftTarget.slug,
        content,
        clientMessageId,
      });
      setSending(false);

      if (!res.ok || !res.conversation || !res.message) {
        setPendingMessages((prev) =>
          prev.map((m) =>
            m.clientMessageId === clientMessageId
              ? { ...m, status: "failed", error: res.error || "Pesan gagal dikirim." }
              : m,
          ),
        );
        return;
      }

      const createdConv = res.conversation;
      const createdMsg = res.message;
      setPendingMessages((prev) =>
        prev.filter((m) => m.clientMessageId !== clientMessageId),
      );
      setDraftTarget(null);
      setSelectedConvId(createdConv.id);
      setMessages([createdMsg]);
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== createdConv.id);
        return [createdConv, ...filtered];
      });
      return;
    }

    // Case 2: Existing conversation
    if (!selectedConvId) {
      setSending(false);
      return;
    }

    const res = await sendMessageApi(selectedConvId, content, clientMessageId);
    setSending(false);

    if (!res.ok || !res.message) {
      setPendingMessages((prev) =>
        prev.map((m) =>
          m.clientMessageId === clientMessageId
            ? { ...m, status: "failed", error: res.error || "Pesan gagal dikirim." }
            : m,
        ),
      );
      return;
    }

    const persisted = res.message;
    setPendingMessages((prev) =>
      prev.filter((m) => m.clientMessageId !== clientMessageId),
    );
    setMessages((prev) =>
      prev.some((m) => m.id === persisted.id) ? prev : [...prev, persisted],
    );
    void loadConversations(true);
  }

  async function handleSend(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const content = inputContent.trim();
    if (!content || sending || isBlocked) return;
    if (!selectedConvId && !draftTarget) return;

    const clientMessageId = createClientMessageId();
    setInputContent("");
    setPendingMessages((prev) => [
      ...prev,
      {
        clientMessageId,
        content,
        createdAt: new Date().toISOString(),
        status: "sending",
      },
    ]);

    await transmitMessage(content, clientMessageId);
  }

  async function handleRetryFailed(pending: PendingMessage) {
    if (sending) return;
    setPendingMessages((prev) =>
      prev.map((m) =>
        m.clientMessageId === pending.clientMessageId
          ? { ...m, status: "sending", error: undefined }
          : m,
      ),
    );
    await transmitMessage(pending.content, pending.clientMessageId);
  }

  async function handleToggleBlock() {
    if (!selectedConv || blocking) return;
    setBlocking(true);
    setActionError(null);
    const res = isBlocked
      ? await unblockConversationApi(selectedConv.id)
      : await blockConversationApi(selectedConv.id);
    setBlocking(false);
    if (!res.ok || !res.conversation) {
      setActionError(res.error || "Gagal memperbarui status blokir.");
      return;
    }
    const updated = res.conversation;
    setConversations((prev) =>
      prev.map((c) => (c.id === updated.id ? updated : c)),
    );
  }

  function handleSelectConversation(convId: string) {
    setDraftTarget(null);
    setDraftError(null);
    setSelectedConvId(convId);
    setMobileChatOpen(true);
  }

  const hasAnyThread = conversations.length > 0 || Boolean(draftTarget) || draftLoading;
  const activeHeaderTitle = selectedConv
    ? conversationDisplayTitle(selectedConv, user.role)
    : draftTarget?.name || "";
  const activeHeaderSubtitle = selectedConv
    ? conversationSubtitle(selectedConv, user.role)
    : draftTarget
      ? [draftTarget.category, draftTarget.location].filter(Boolean).join(" · ")
      : "";
  const activeHeaderSlug = selectedConv?.businessSlug || draftTarget?.slug;
  const activeHeaderAvatar = selectedConv
    ? conversationAvatarSrc(selectedConv, user.role)
    : draftTarget
      ? draftTarget.logo ||
        resolveBusinessCover(draftTarget.slug, draftTarget.coverImage, draftTarget.name)
      : undefined;

  const canProposeCollaboration =
    isMitra &&
    !isBlocked &&
    Boolean(selectedConv?.businessId || draftTarget?.id);

  const proposalBusiness = selectedConv?.businessId
    ? {
        id: selectedConv.businessId,
        name: selectedConv.businessName || selectedConv.otherParticipantName,
        slug: selectedConv.businessSlug || "",
        category: selectedConv.businessCategory,
      }
    : draftTarget
      ? {
          id: draftTarget.id,
          name: draftTarget.name,
          slug: draftTarget.slug,
          category: draftTarget.category,
        }
      : undefined;

  return (
    <div className="flex flex-col gap-3">
      {/* Simple Page Title */}
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-[#172720] sm:text-[26px]">
          Pesan
        </h1>
        {onExplore && isMitra ? (
          <Button
            type="button"
            variant="outline"
            onClick={onExplore}
            className="h-8 rounded-lg border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
          >
            <Compass className="size-3.5" aria-hidden="true" />
            <span>Jelajahi UMKM</span>
          </Button>
        ) : null}
      </div>

      {/* Unified Full-Width Viewport-Fitted Workspace */}
      {!loadingConvs && !convsError && !hasAnyThread ? (
        <div className="flex min-h-[420px] flex-col items-center justify-center rounded-lg border border-[#E3E7E2] bg-white px-6 py-12 text-center">
          <div className="flex size-11 items-center justify-center rounded-lg border border-[#E3E7E2] bg-[#EDF4EE] text-[#123C30]">
            <MessageSquare className="size-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[#172720]">
            {isMitra ? "Belum ada percakapan" : "Belum ada pesan masuk"}
          </h2>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#5C6B63]">
            {isMitra
              ? "Mulai diskusi dengan pelaku UMKM langsung dari halaman profil bisnis tanpa harus menunggu proposal disetujui."
              : "Pesan, pertanyaan, dan diskusi awal dari calon mitra terkait profil bisnis Anda akan muncul di sini."}
          </p>
          {isMitra && onExplore ? (
            <Button
              type="button"
              onClick={onExplore}
              className="mt-5 h-9 rounded-lg bg-[#123C30] px-4 text-[13px] font-medium text-white hover:bg-[#0D2E25]"
            >
              <Compass className="size-3.5" aria-hidden="true" />
              <span>Jelajahi UMKM</span>
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="flex h-[calc(100dvh-10rem)] min-h-[500px] w-full overflow-hidden rounded-lg border border-[#E3E7E2] bg-white">
          {/* LEFT PANEL: Conversation List */}
          <aside
            aria-label="Daftar percakapan"
            className={`w-full shrink-0 flex-col border-r border-[#E3E7E2] bg-[#F7F8F5]/55 md:flex md:w-80 lg:w-88 ${
              mobileChatOpen ? "hidden" : "flex"
            }`}
          >
            <div className="flex items-center gap-2 border-b border-[#E3E7E2] bg-white p-3">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#5C6B63]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Cari percakapan"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari percakapan..."
                  className="h-9 w-full rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] pl-8 pr-3 text-sm text-[#172720] placeholder:text-[#5C6B63]/70 focus:border-[#123C30] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadConversations(false)}
                aria-label="Perbarui percakapan"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#E3E7E2] bg-white text-[#5C6B63] transition-colors hover:bg-[#EDF4EE] hover:text-[#123C30]"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#E3E7E2]/70">
              {/* Draft New Conversation Entry */}
              {draftTarget ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedConvId(null);
                    setMobileChatOpen(true);
                  }}
                  className={`flex w-full items-start gap-3 px-3.5 py-3 text-left transition-colors ${
                    !selectedConvId
                      ? "border-l-2 border-l-[#123C30] bg-[#EDF4EE]/75"
                      : "hover:bg-white"
                  }`}
                >
                  <ConversationAvatar
                    name={draftTarget.name}
                    src={
                      draftTarget.logo ||
                      resolveBusinessCover(
                        draftTarget.slug,
                        draftTarget.coverImage,
                        draftTarget.name,
                      )
                    }
                    contain={Boolean(draftTarget.logo)}
                    className="size-10"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-[#172720]">
                        {draftTarget.name}
                      </span>
                      <span className="shrink-0 rounded bg-[#EDF4EE] px-1.5 py-0.5 text-[10px] font-medium text-[#123C30]">
                        Baru
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#5C6B63]">
                      {draftTarget.category} · {draftTarget.location}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#5C6B63]">
                      Tulis pesan pertama Anda...
                    </p>
                  </div>
                </button>
              ) : null}

              {loadingConvs ? (
                <div className="space-y-3 p-3.5" aria-busy="true" aria-label="Memuat daftar percakapan">
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="flex items-center gap-3">
                      <div className="size-10 shrink-0 animate-pulse rounded-lg bg-[#E3E7E2]/70" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3.5 w-2/3 animate-pulse rounded bg-[#E3E7E2]/70" />
                        <div className="h-3 w-4/5 animate-pulse rounded bg-[#E3E7E2]/50" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : convsError ? (
                <div role="alert" className="p-4 text-center">
                  <p className="text-xs text-rose-700">{convsError}</p>
                  <button
                    type="button"
                    onClick={() => void loadConversations(false)}
                    className="mt-2 text-xs font-medium text-[#123C30] hover:underline"
                  >
                    Coba lagi
                  </button>
                </div>
              ) : filteredConversations.length === 0 && !draftTarget ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-xs font-medium text-[#172720]">
                    Tidak ada percakapan ditemukan
                  </p>
                  <p className="mt-1 text-xs text-[#5C6B63]">
                    Coba kata kunci pencarian lain.
                  </p>
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const isActive = conv.id === selectedConvId;
                  const title = conversationDisplayTitle(conv, user.role);
                  const subtitle = conversationSubtitle(conv, user.role);
                  const avatarSrc = conversationAvatarSrc(conv, user.role);
                  const preview = conv.lastMessage
                    ? conv.lastMessage.messageType === "collaboration_event"
                      ? `Proposal: ${conv.latestCollaboration?.title || conv.lastMessage.content}`
                      : conv.lastMessage.content
                    : "Percakapan dibuka";
                  const timeLabel = formatConversationTime(
                    conv.lastMessage?.createdAt || conv.updatedAt,
                  );

                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => handleSelectConversation(conv.id)}
                      className={`flex w-full items-start gap-3 px-3.5 py-3 text-left transition-colors focus-visible:bg-[#EDF4EE] focus-visible:outline-none ${
                        isActive
                          ? "border-l-2 border-l-[#123C30] bg-[#EDF4EE]/75"
                          : "bg-transparent hover:bg-white"
                      }`}
                    >
                      <ConversationAvatar
                        name={title}
                        src={avatarSrc}
                        contain={Boolean(isMitra ? conv.businessLogo : conv.otherParticipantAvatar)}
                        className="size-10"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className={`truncate text-sm ${
                              conv.unreadCount > 0
                                ? "font-semibold text-[#172720]"
                                : "font-medium text-[#172720]"
                            }`}
                          >
                            {title}
                          </span>
                          <span className="shrink-0 text-[11px] tabular-nums text-[#5C6B63]">
                            {timeLabel}
                          </span>
                        </div>

                        <p className="mt-0.5 truncate text-xs text-[#5C6B63]">
                          {subtitle}
                        </p>

                        <div className="mt-1 flex items-center justify-between gap-2">
                          <p
                            className={`truncate text-xs ${
                              conv.unreadCount > 0
                                ? "font-medium text-[#172720]"
                                : "text-[#5C6B63]"
                            }`}
                          >
                            {preview}
                          </p>
                          {conv.unreadCount > 0 ? (
                            <span
                              aria-label={`${conv.unreadCount} pesan belum dibaca`}
                              className="flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full bg-[#123C30] px-1.5 text-[10px] font-semibold tabular-nums text-[#AEDB70]"
                            >
                              {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* RIGHT PANEL: Active Chat / Draft Composer */}
          <section
            aria-label="Ruang percakapan"
            className={`min-w-0 flex-1 flex-col bg-white ${
              mobileChatOpen ? "flex" : "hidden md:flex"
            }`}
          >
            {draftLoading ? (
              <div className="flex flex-1 items-center justify-center gap-2 text-sm text-[#5C6B63]">
                <Loader2 className="size-4 animate-spin text-[#123C30]" aria-hidden="true" />
                <span>Menyiapkan percakapan...</span>
              </div>
            ) : draftError ? (
              <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                <AlertCircle className="size-7 text-rose-600" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-[#172720]">
                  Percakapan tidak dapat dibuka
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#5C6B63]">{draftError}</p>
              </div>
            ) : selectedConv || draftTarget ? (
              <>
                {/* Conversation Header */}
                <header className="flex items-center justify-between gap-3 border-b border-[#E3E7E2] bg-white px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setMobileChatOpen(false)}
                      aria-label="Kembali ke daftar percakapan"
                      className="flex size-8 shrink-0 items-center justify-center rounded-md border border-[#E3E7E2] text-[#172720] hover:bg-[#EDF4EE] md:hidden"
                    >
                      <ArrowLeft className="size-4" aria-hidden="true" />
                    </button>
                    <ConversationAvatar
                      name={activeHeaderTitle}
                      src={activeHeaderAvatar}
                      contain={Boolean(
                        isMitra
                          ? selectedConv?.businessLogo || draftTarget?.logo
                          : selectedConv?.otherParticipantAvatar,
                      )}
                      className="size-9"
                    />
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-semibold text-[#172720]">
                        {activeHeaderTitle}
                      </h2>
                      <p className="truncate text-xs text-[#5C6B63]">
                        {activeHeaderSubtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {activeHeaderSlug ? (
                      <Link
                        href={ROUTES.business(activeHeaderSlug)}
                        className="hidden h-8 items-center gap-1 rounded-lg border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] sm:inline-flex"
                      >
                        <span>Lihat Profil</span>
                        <ArrowUpRight className="size-3" aria-hidden="true" />
                      </Link>
                    ) : null}

                    {canProposeCollaboration ? (
                      <Button
                        type="button"
                        onClick={() => setCollabModalOpen(true)}
                        className="h-8 rounded-lg bg-[#123C30] px-3 text-xs font-medium text-white hover:bg-[#0D2E25]"
                      >
                        <Handshake className="size-3.5 text-[#AEDB70]" aria-hidden="true" />
                        <span className="hidden sm:inline">Ajukan Kolaborasi</span>
                        <span className="sm:hidden">Kolaborasi</span>
                      </Button>
                    ) : null}

                    {selectedConv ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label="Opsi percakapan"
                          className="flex size-8 items-center justify-center rounded-lg border border-[#E3E7E2] bg-white text-[#5C6B63] transition-colors hover:bg-[#EDF4EE] hover:text-[#172720]"
                        >
                          <MoreHorizontal className="size-4" aria-hidden="true" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className={`${styles.portal} w-52 rounded-lg border border-[#E3E7E2] p-1.5 shadow-md`}
                        >
                          {activeHeaderSlug ? (
                            <DropdownMenuItem asChild className="min-h-8 rounded-md text-xs sm:hidden">
                              <Link href={ROUTES.business(activeHeaderSlug)}>
                                <ArrowUpRight className="size-3.5" aria-hidden="true" />
                                Lihat Profil Bisnis
                              </Link>
                            </DropdownMenuItem>
                          ) : null}
                          {selectedConv.latestCollaboration ? (
                            <DropdownMenuItem
                              className="min-h-8 cursor-pointer rounded-md text-xs"
                              onSelect={() =>
                                setDetailProposalId(
                                  selectedConv.latestCollaboration!.id,
                                )
                              }
                            >
                              <Handshake className="size-3.5" aria-hidden="true" />
                              Detail Proposal Terakhir
                            </DropdownMenuItem>
                          ) : null}
                          {onNavigateRequests ? (
                            <DropdownMenuItem
                              className="min-h-8 cursor-pointer rounded-md text-xs"
                              onSelect={onNavigateRequests}
                            >
                              <Handshake className="size-3.5" aria-hidden="true" />
                              Permintaan Kolaborasi
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuSeparator className="bg-[#E3E7E2]" />
                          {!isBlocked || blockedByMe ? (
                            <DropdownMenuItem
                              disabled={blocking}
                              className="min-h-8 cursor-pointer rounded-md text-xs"
                              onSelect={() => void handleToggleBlock()}
                            >
                              {blockedByMe ? (
                                <>
                                  <ShieldOff className="size-3.5" aria-hidden="true" />
                                  Buka Blokir Percakapan
                                </>
                              ) : (
                                <>
                                  <Ban className="size-3.5" aria-hidden="true" />
                                  Blokir Percakapan
                                </>
                              )}
                            </DropdownMenuItem>
                          ) : null}
                          <DropdownMenuItem
                            className="min-h-8 cursor-pointer rounded-md text-xs text-rose-700"
                            onSelect={() => setReportConvId(selectedConv.id)}
                          >
                            <Flag className="size-3.5" aria-hidden="true" />
                            Laporkan Percakapan
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : null}
                  </div>
                </header>

                {actionError ? (
                  <div
                    role="alert"
                    className="flex items-center gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-800"
                  >
                    <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>{actionError}</span>
                  </div>
                ) : null}

                {/* Independent Scrolling Message History */}
                <div
                  ref={messagesContainerRef}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    const distFromBottom =
                      el.scrollHeight - el.scrollTop - el.clientHeight;
                    shouldStickToBottomRef.current = distFromBottom < 80;
                  }}
                  className="flex-1 overflow-y-auto bg-[#F7F8F5]/60 px-4 py-4 space-y-2.5"
                >
                  {selectedConv && hasMore ? (
                    <div className="flex justify-center pb-2">
                      <button
                        type="button"
                        disabled={loadingOlder}
                        onClick={() => void loadOlderMessages()}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E3E7E2] bg-white px-3 py-1 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] disabled:opacity-50"
                      >
                        {loadingOlder ? (
                          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                        ) : null}
                        <span>
                          {loadingOlder ? "Memuat..." : "Muat pesan sebelumnya"}
                        </span>
                      </button>
                    </div>
                  ) : null}

                  {loadingMsgs ? (
                    <div className="flex items-center justify-center gap-2 py-10 text-xs text-[#5C6B63]">
                      <Loader2 className="size-4 animate-spin text-[#123C30]" aria-hidden="true" />
                      <span>Memuat riwayat pesan...</span>
                    </div>
                  ) : msgsError ? (
                    <div role="alert" className="mx-auto max-w-sm rounded-lg border border-rose-200 bg-white p-4 text-center">
                      <p className="text-xs text-rose-700">{msgsError}</p>
                      {selectedConv ? (
                        <button
                          type="button"
                          onClick={() => void loadMessages(selectedConv.id)}
                          className="mt-2 text-xs font-medium text-[#123C30] hover:underline"
                        >
                          Coba lagi
                        </button>
                      ) : null}
                    </div>
                  ) : messages.length === 0 && pendingMessages.length === 0 ? (
                    <div className="mx-auto my-8 max-w-md rounded-lg border border-[#E3E7E2] bg-white p-5 text-center">
                      <p className="text-sm font-semibold text-[#172720]">
                        {draftTarget
                          ? `Mulai diskusi dengan ${draftTarget.name}`
                          : "Belum ada pesan di percakapan ini"}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C6B63]">
                        Perkenalkan kebutuhan bisnis Anda atau tanyakan detail produk dan peluang kerja sama. Percakapan akan tersimpan saat pesan pertama dikirim.
                      </p>
                    </div>
                  ) : (
                    <>
                      {messages.map((m, idx) => {
                        const prev = idx > 0 ? messages[idx - 1] : undefined;
                        const showDate = isDifferentDay(prev?.createdAt, m.createdAt);
                        const isMine = m.senderId === user.id;

                        return (
                          <div key={m.id}>
                            {showDate ? (
                              <div className="my-3 flex items-center justify-center">
                                <span className="rounded-full border border-[#E3E7E2] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#5C6B63]">
                                  {formatDateSeparator(m.createdAt)}
                                </span>
                              </div>
                            ) : null}

                            {m.messageType === "collaboration_event" && m.collaboration ? (
                              <CollaborationEventCard
                                card={m.collaboration}
                                onViewDetail={(reqId) => setDetailProposalId(reqId)}
                              />
                            ) : (
                              <div
                                className={`flex flex-col ${
                                  isMine ? "items-end" : "items-start"
                                }`}
                              >
                                <div
                                  className={`max-w-[82%] sm:max-w-[70%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                                    isMine
                                      ? "bg-[#123C30] text-white"
                                      : "border border-[#E3E7E2] bg-white text-[#172720]"
                                  }`}
                                >
                                  <p className="whitespace-pre-wrap break-words">
                                    {m.content}
                                  </p>
                                  <div
                                    className={`mt-1 flex items-center justify-end gap-1 text-[11px] tabular-nums ${
                                      isMine ? "text-white/70" : "text-[#5C6B63]"
                                    }`}
                                  >
                                    <span>{formatMessageTime(m.createdAt)}</span>
                                    {isMine ? (
                                      m.readAt ? (
                                        <CheckCheck
                                          aria-label="Dibaca"
                                          className="size-3.5 text-[#AEDB70]"
                                        />
                                      ) : (
                                        <Check
                                          aria-label="Terkirim"
                                          className="size-3.5 text-white/65"
                                        />
                                      )
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Optimistic / Failed outgoing messages with retry */}
                      {pendingMessages.map((pm) => (
                        <div key={pm.clientMessageId} className="flex flex-col items-end">
                          <div
                            className={`max-w-[82%] sm:max-w-[70%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                              pm.status === "failed"
                                ? "border border-rose-300 bg-rose-50 text-rose-900"
                                : "bg-[#123C30]/85 text-white"
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">
                              {pm.content}
                            </p>
                            <div
                              className={`mt-1 flex items-center justify-end gap-1.5 text-[11px] ${
                                pm.status === "failed"
                                  ? "text-rose-700"
                                  : "text-white/75"
                              }`}
                            >
                              {pm.status === "sending" ? (
                                <span>Mengirim...</span>
                              ) : (
                                <>
                                  <span>{pm.error || "Gagal terkirim"}</span>
                                  <button
                                    type="button"
                                    onClick={() => void handleRetryFailed(pm)}
                                    className="inline-flex items-center gap-0.5 font-semibold underline"
                                  >
                                    <RotateCcw className="size-3" aria-hidden="true" />
                                    <span>Coba lagi</span>
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Bottom Message Composer or Blocked Banner */}
                {isBlocked ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E3E7E2] bg-[#F7F8F5] px-4 py-3 text-xs text-[#5C6B63]">
                    <span>
                      {blockedByMe
                        ? "Anda memblokir percakapan ini. Buka blokir untuk kembali mengirim pesan."
                        : "Percakapan ini diblokir sehingga pesan baru tidak dapat dikirim."}
                    </span>
                    {blockedByMe ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={blocking}
                        onClick={() => void handleToggleBlock()}
                        className="h-8 rounded-lg border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720]"
                      >
                        {blocking ? "Memproses..." : "Buka Blokir"}
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <form
                    onSubmit={(e) => void handleSend(e)}
                    className="border-t border-[#E3E7E2] bg-white p-3"
                  >
                    <div className="flex items-end gap-2">
                      <label htmlFor="chat-composer" className="sr-only">
                        Tulis pesan
                      </label>
                      <textarea
                        id="chat-composer"
                        rows={2}
                        maxLength={4000}
                        value={inputContent}
                        onChange={(e) => setInputContent(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void handleSend();
                          }
                        }}
                        placeholder="Tulis pesan... (Enter untuk kirim, Shift+Enter baris baru)"
                        className="min-h-[44px] max-h-32 flex-1 resize-none rounded-lg border border-[#CFD6CE] bg-white px-3 py-2 text-sm leading-relaxed text-[#172720] placeholder:text-[#5C6B63]/70 focus:border-[#123C30] focus:outline-none focus:ring-1 focus:ring-[#123C30]"
                      />
                      <Button
                        type="submit"
                        disabled={sending || !inputContent.trim()}
                        className="h-10 shrink-0 rounded-lg bg-[#123C30] px-4 text-xs font-medium text-white hover:bg-[#0D2E25] disabled:opacity-50"
                      >
                        {sending ? (
                          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Send className="size-4" aria-hidden="true" />
                        )}
                        <span className="hidden sm:inline">Kirim</span>
                      </Button>
                    </div>
                    {inputContent.length > 3500 ? (
                      <p className="mt-1 text-right text-[11px] tabular-nums text-[#5C6B63]">
                        {inputContent.length}/4000 karakter
                      </p>
                    ) : null}
                  </form>
                )}
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <MessageSquare className="size-7 text-[#5C6B63]/50" aria-hidden="true" />
                <p className="mt-2.5 text-sm font-semibold text-[#172720]">
                  Pilih percakapan
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#5C6B63]">
                  Pilih salah satu percakapan di panel kiri untuk melihat riwayat dan membalas pesan.
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Formal Collaboration Proposal Modal launched directly from conversation header */}
      {canProposeCollaboration && proposalBusiness ? (
        <CollaborationModal
          open={collabModalOpen}
          onOpenChange={setCollabModalOpen}
          targetUser={{
            id: selectedConv?.otherParticipantId || "",
            name: selectedConv?.otherParticipantName || draftTarget?.ownerName || proposalBusiness.name,
            role: "umkm",
          }}
          business={proposalBusiness}
          conversationId={selectedConv?.id}
          currentUser={user}
          onSuccess={() => {
            if (selectedConv) {
              void loadMessages(selectedConv.id, { silent: false });
            }
            void loadConversations(true);
          }}
        />
      ) : null}

      {/* Proposal Detail & Live Status Dialog */}
      <ProposalDetailDialog
        requestId={detailProposalId}
        currentUser={user}
        onClose={() => setDetailProposalId(null)}
        onStatusChanged={() => {
          if (selectedConv) {
            void loadMessages(selectedConv.id, { silent: false });
          }
          void loadConversations(true);
        }}
        onNavigateRequests={onNavigateRequests}
        onNavigateHistory={onNavigateHistory}
      />

      {/* Report Conversation Dialog */}
      <ReportConversationDialog
        conversationId={reportConvId}
        counterpartName={activeHeaderTitle}
        onClose={() => setReportConvId(null)}
      />
    </div>
  );
}
