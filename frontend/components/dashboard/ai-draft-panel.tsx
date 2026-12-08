"use client";

import Image from "next/image";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import { draftProfileApi, type DraftProfileOptions } from "@/lib/api";
import type { ProfileForm, WorkspaceView } from "@/lib/dashboard";
import type { AIDraftProfile } from "@/types/business";
import { AiMarkdown } from "./ai-markdown";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  draft?: AIDraftProfile | null;
  draftStatus?: "generated" | "applied" | "dismissed";
  streaming?: boolean;
  isError?: boolean;
  retryPrompt?: string;
}

const STARTER_SUGGESTIONS: Array<{
  label: string;
  prompt: string;
}> = [
  {
    label: "Lengkapi profil bisnis",
    prompt:
      "Bantu saya mengevaluasi dan melengkapi profil bisnis ini agar lebih jelas bagi calon mitra.",
  },
  {
    label: "Susun cerita usaha",
    prompt:
      "Bantu saya menyusun cerita usaha dan tonggak perjalanan bisnis. Informasi apa saja yang perlu saya ceritakan?",
  },
  {
    label: "Buat Business Model Canvas",
    prompt:
      "Bantu saya menyusun 9 blok Business Model Canvas untuk usaha ini. Mulai dari pertanyaan pertama.",
  },
  {
    label: "Tentukan kebutuhan kemitraan",
    prompt:
      "Bantu saya merumuskan jenis kemitraan dan tujuan kolaborasi yang paling relevan untuk usaha ini.",
  },
];

const SUPPORTED_SECTIONS: Array<{
  label: string;
  view: WorkspaceView;
}> = [
  { label: "Profil Bisnis", view: "profiles" },
  { label: "Cerita Usaha", view: "story" },
  { label: "Business Model Canvas", view: "canvas" },
  { label: "Peluang Kemitraan", view: "saved" },
];

const CONTEXTUAL_GUIDES = [
  {
    title: "Latar belakang usaha",
    text: "Tahun berdiri, lokasi, dan awal mula usaha dijalankan.",
  },
  {
    title: "Produk atau layanan",
    text: "Produk utama, bahan baku, dan nilai keunggulan bisnis.",
  },
  {
    title: "Target pelanggan",
    text: "Pembeli utama, saluran penjualan, dan cara melayani pelanggan.",
  },
  {
    title: "Pengembangan bisnis",
    text: "Rencana pertumbuhan dan jenis mitra yang sedang dicari.",
  },
] as const;

const MAX_INPUT_LENGTH = 5000;

function LumoraSymbol({ size = 24 }: { size?: number }) {
  return (
    <Image
      src="/img/logo-symbol.png"
      alt="LUMORA"
      width={size}
      height={size}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}

function getDraftSections(draft: AIDraftProfile): string[] {
  const sections: string[] = [];
  if (
    draft.name ||
    draft.category ||
    draft.location ||
    draft.foundedYear ||
    draft.description ||
    draft.owner.name
  ) {
    sections.push("Profil Bisnis");
  }
  if (draft.story || draft.milestones.length > 0) {
    sections.push("Cerita Usaha");
  }
  if (draft.bmc.length > 0) {
    sections.push("Business Model Canvas");
  }
  if (draft.seeking.length > 0 || draft.seekingObjective) {
    sections.push("Peluang Kemitraan");
  }
  return sections;
}

export function AIDraftPanel({
  disabled,
  dirty,
  businessId,
  form,
  businessName,
  businessSelector,
  onApply,
  onSessionExpired,
  onBusyChange,
  onNavigateView,
}: {
  _emailVerified?: boolean;
  emailVerified?: boolean;
  disabled: boolean;
  dirty?: boolean;
  creating?: boolean;
  businessId?: string;
  form?: ProfileForm;
  businessName?: string;
  businessSelector?: ReactNode;
  onApply: (draft: AIDraftProfile) => void;
  onSessionExpired: () => void;
  onBusyChange: (busy: boolean) => void;
  onNavigateView?: (view: WorkspaceView) => void;
}) {
  const threadKey = businessId || "new";
  const [threadsByBusiness, setThreadsByBusiness] = useState<
    Record<string, ChatMessage[]>
  >({});
  const [input, setInput] = useState("");
  const [generating, setGenerating] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [expandedDraftIds, setExpandedDraftIds] = useState<Record<string, boolean>>({});
  const [appliedWhileDirty, setAppliedWhileDirty] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottomRef = useRef(true);
  const copyTimerRef = useRef<number | null>(null);
  const msgSeqRef = useRef(0);

  const messages = useMemo(
    () => threadsByBusiness[threadKey] ?? [],
    [threadsByBusiness, threadKey]
  );
  const isEmpty = messages.length === 0;
  const activeName = businessName || form?.name?.trim() || "bisnis Anda";

  // Abort any in-flight stream on unmount or business switch
  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, [threadKey]);

  // Auto-grow composer textarea smoothly up to 180px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input, isEmpty]);

  // Keep viewport anchored to the newest chunk unless user scrolled up
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || !stickToBottomRef.current) return;
    container.scrollTop = container.scrollHeight;
  }, [messages, generating]);

  function handleThreadScroll() {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 80;
  }

  function updateThread(
    key: string,
    updater: (prev: ChatMessage[]) => ChatMessage[]
  ) {
    setThreadsByBusiness((prev) => ({
      ...prev,
      [key]: updater(prev[key] ?? []),
    }));
  }

  function buildBusinessContext(): DraftProfileOptions["businessContext"] {
    if (!form) {
      return businessName ? { name: businessName } : undefined;
    }
    return {
      name: form.name || businessName || "",
      category: form.category,
      location: form.location,
      foundedYear: form.foundedYear,
      description: form.description,
      story: form.story,
      milestonesCount: form.milestones.filter((m) => m.title?.trim()).length,
      bmcCount: form.bmc.filter((b) => b.label?.trim() && b.value?.trim()).length,
      seeking: form.seeking,
      seekingObjective: form.seekingObjective,
    };
  }

  function handleStop() {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }

  async function sendMessage(
    rawText?: string,
    overrideBaseMessages?: ChatMessage[]
  ) {
    const text = (rawText ?? input).trim();
    if (!text || generating || disabled || controllerRef.current) return;
    if (text.length > MAX_INPUT_LENGTH) return;

    const targetKey = threadKey;
    const currentMessages =
      overrideBaseMessages ?? threadsByBusiness[targetKey] ?? [];
    const cleanedHistory = currentMessages
      .filter((m) => !m.isError && m.content.trim())
      .map((m) => ({ role: m.role, content: m.content }));
    if (
      cleanedHistory.length > 0 &&
      cleanedHistory[cleanedHistory.length - 1].role === "user" &&
      cleanedHistory[cleanedHistory.length - 1].content === text
    ) {
      cleanedHistory.pop();
    }
    const history = cleanedHistory.slice(-10);

    const userMsgId = `u-${++msgSeqRef.current}`;
    const assistantMsgId = `a-${++msgSeqRef.current}`;

    stickToBottomRef.current = true;
    if (rawText === undefined) setInput("");
    setShowGuide(false);

    updateThread(targetKey, (prev) => {
      const base = overrideBaseMessages ?? prev;
      return [
        ...base,
        { id: userMsgId, role: "user", content: text },
        { id: assistantMsgId, role: "assistant", content: "", streaming: true },
      ];
    });

    const controller = new AbortController();
    controllerRef.current = controller;
    setGenerating(true);
    onBusyChange(true);

    let streamedText = "";

    const result = await draftProfileApi(text, {
      mode: "auto",
      stream: true,
      signal: controller.signal,
      history,
      businessContext: buildBusinessContext(),
      onDelta: (chunk) => {
        streamedText += chunk;
        updateThread(targetKey, (prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? { ...m, content: streamedText, streaming: true }
              : m
          )
        );
      },
    });

    controllerRef.current = null;
    setGenerating(false);
    onBusyChange(false);

    if (result.aborted) {
      updateThread(targetKey, (prev) =>
        prev
          .map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content:
                    streamedText.trim() ||
                    "Pembuatan respons dihentikan.",
                  streaming: false,
                }
              : m
          )
      );
      return;
    }

    if (!result.ok) {
      if (result.code === "unauthenticated") {
        updateThread(targetKey, (prev) =>
          prev.filter((m) => m.id !== assistantMsgId)
        );
        return onSessionExpired();
      }
      const errorText =
        result.code === "rate_limited"
          ? "Batas penggunaan AI per jam tercapai. Tunggu sebentar sebelum mencoba lagi."
          : result.error || "Lumora AI tidak dapat merespons saat ini. Silakan coba lagi.";

      updateThread(targetKey, (prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content: errorText,
                streaming: false,
                isError: true,
                retryPrompt: text,
              }
            : m
        )
      );
      return;
    }

    const hasDraft = result.responseType === "draft" && Boolean(result.draft);
    const finalContent =
      (result.streamed ? streamedText : result.reply)?.trim() ||
      (hasDraft
        ? "Draf bisnis telah disusun berdasarkan cerita usaha Anda. Silakan tinjau ringkasannya di bawah sebelum diterapkan ke form."
        : "Permintaan Anda telah diproses.");

    updateThread(targetKey, (prev) =>
      prev.map((m) =>
        m.id === assistantMsgId
          ? {
              ...m,
              content: finalContent,
              draft: hasDraft ? result.draft : null,
              draftStatus: hasDraft ? "generated" : undefined,
              streaming: false,
            }
          : m
      )
    );
  }

  function handleRetry(messageId: string, promptText: string) {
    if (generating || disabled) return;
    const current = threadsByBusiness[threadKey] ?? [];
    const idx = current.findIndex((m) => m.id === messageId);
    const removeStart =
      idx > 0 && current[idx - 1].role === "user" ? idx - 1 : idx;
    const truncated =
      idx === -1
        ? current
        : [...current.slice(0, removeStart), ...current.slice(idx + 1)];
    void sendMessage(promptText, truncated);
  }

  function handleRegenerate(messageId: string) {
    if (generating || disabled) return;
    const current = threadsByBusiness[threadKey] ?? [];
    const idx = current.findIndex((m) => m.id === messageId);
    if (idx <= 0) return;
    const prevUser = current[idx - 1];
    if (prevUser.role !== "user" || !prevUser.content.trim()) return;
    const baseBeforeTurn = current.slice(0, idx - 1);
    void sendMessage(prevUser.content, baseBeforeTurn);
  }

  async function handleCopyMessage(messageId: string, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(messageId);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId((prev) => (prev === messageId ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard permission denials cleanly
    }
  }

  function handleApplyDraft(messageId: string, draft: AIDraftProfile) {
    onApply(draft);
    setAppliedWhileDirty((prev) => ({ ...prev, [messageId]: true }));
    updateThread(threadKey, (prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, draftStatus: "applied" } : m
      )
    );
  }

  function handleDismissDraft(messageId: string) {
    updateThread(threadKey, (prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, draftStatus: "dismissed" } : m
      )
    );
  }

  function handleResetConversation() {
    if (generating) handleStop();
    setThreadsByBusiness((prev) => ({ ...prev, [threadKey]: [] }));
    setInput("");
    textareaRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  }

  const trimmedInput = input.trim();
  const canSend =
    !disabled &&
    !generating &&
    trimmedInput.length >= 2 &&
    input.length <= MAX_INPUT_LENGTH;

  const composerBox = (
    <div className="w-full">
      <div className="flex min-h-[104px] w-full flex-col justify-between rounded-[14px] border border-[#E4E7E5] bg-white px-4 py-3.5 transition-colors focus-within:border-[#123C30] focus-within:ring-2 focus-within:ring-[#123C30]/10">
        <textarea
          ref={textareaRef}
          id="ai-narrative"
          rows={2}
          value={input}
          maxLength={MAX_INPUT_LENGTH}
          disabled={disabled || generating}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ceritakan usaha atau tanyakan sesuatu tentang bisnismu..."
          aria-label="Pesan untuk Lumora AI"
          className="max-h-[180px] min-h-[44px] w-full resize-none bg-transparent text-[15px] leading-[1.6] text-[#171717] placeholder:text-[#6B7280]/80 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xs text-[#6B7280] tabular-nums">
            {input.length >= 150
              ? `${input.length.toLocaleString("id-ID")} / 5.000 karakter`
              : "Enter kirim · Shift+Enter baris baru"}
          </span>

          <div className="flex shrink-0 items-center">
            {generating ? (
              <button
                type="button"
                onClick={handleStop}
                aria-label="Hentikan respons AI"
                title="Hentikan respons"
                className="inline-flex size-9 items-center justify-center rounded-lg border border-[#E4E7E5] bg-white text-[#171717] transition-colors hover:bg-[#F7F8F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
              >
                <Square className="size-3.5 fill-current" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!canSend}
                onClick={() => void sendMessage()}
                aria-label="Kirim pesan"
                title="Kirim pesan (Enter)"
                className="inline-flex size-9 items-center justify-center rounded-lg bg-[#123C30] text-white transition-colors hover:bg-[#0D2E25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30] disabled:cursor-not-allowed disabled:bg-[#E4E7E5] disabled:text-[#9CA3AF]"
              >
                <ArrowUp className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-2 text-center text-xs text-[#6B7280]">
        Lumora AI dapat melakukan kesalahan. Tinjau informasi sebelum menyimpannya.
      </p>
    </div>
  );

  return (
    <div className="flex h-[calc(100svh-5.75rem)] min-h-[520px] w-full flex-col overflow-x-hidden">
      {/* Unified Conversation Header */}
      <div className="mx-auto flex w-full max-w-[800px] shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-[#E4E7E5]/80 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {businessSelector}
          {dirty ? (
            <span className="hidden text-xs text-[#6B7280] sm:inline">
              Perubahan belum disimpan
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setShowGuide((prev) => !prev)}
            aria-expanded={showGuide}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#123C30] ${
              showGuide
                ? "border-[#123C30]/35 bg-white text-[#123C30]"
                : "border-[#E4E7E5] bg-white text-[#6B7280] hover:text-[#171717]"
            }`}
          >
            <HelpCircle className="size-4" aria-hidden="true" />
            <span>Panduan</span>
          </button>

          {!isEmpty ? (
            <button
              type="button"
              onClick={handleResetConversation}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E4E7E5] bg-white px-3 text-[13px] font-medium text-[#6B7280] transition-colors hover:text-[#171717] focus-visible:outline-2 focus-visible:outline-[#123C30]"
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              <span>Chat Baru</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Contextual Writing Guidance (on-demand only, never permanent sidebar) */}
      {showGuide ? (
        <div className="mx-auto mt-3 w-full max-w-[800px] shrink-0 rounded-xl border border-[#E4E7E5] bg-white p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#171717]">
                Panduan berdiskusi &amp; menyusun draft
              </p>
              <p className="mt-0.5 text-[13px] text-[#6B7280]">
                Tanyakan apa saja soal bisnis Anda, atau ceritakan fakta berikut
                agar Lumora AI dapat menyusun draft profil secara terstruktur:
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label="Tutup panduan"
              className="flex size-7 shrink-0 items-center justify-center rounded-md text-[#6B7280] hover:bg-[#F7F8F5] hover:text-[#171717]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#E4E7E5] pt-3 sm:grid-cols-2">
            {CONTEXTUAL_GUIDES.map((item) => (
              <div key={item.title} className="min-w-0">
                <p className="text-[13px] font-medium text-[#171717]">
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#6B7280]">
                  {item.text}
                </p>
              </div>
            ))}
          </div>

          <p className="mt-3 border-t border-[#E4E7E5] pt-2.5 text-xs text-[#6B7280]">
            Bagian yang didukung: Profil Bisnis, Cerita Usaha, Business Model
            Canvas, dan Peluang Kemitraan. Draft tidak akan mengubah form
            sebelum Anda klik Terapkan ke form.
          </p>
        </div>
      ) : null}

      {/* Main Conversational Body */}
      {isEmpty ? (
        /* EMPTY CONVERSATION STATE — Centered Welcome Screen */
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto py-6">
          <div className="mx-auto w-full max-w-[800px] space-y-6">
            <div className="flex flex-col items-center text-center">
              <LumoraSymbol size={36} />
              <h1 className="mt-4 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-[#171717] sm:text-[32px]">
                Apa yang ingin kamu kembangkan?
              </h1>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#6B7280]">
                Diskusikan strategi atau ceritakan perjalanan{" "}
                <span className="font-medium text-[#171717]">{activeName}</span>{" "}
                untuk menyusun profil bisnis, cerita usaha, Business Model
                Canvas, dan kebutuhan kemitraan.
              </p>
            </div>

            <div>{composerBox}</div>

            {/* Four Compact Starter Suggestions */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {STARTER_SUGGESTIONS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={disabled || generating}
                  onClick={() => void sendMessage(item.prompt)}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E7E5] bg-white px-4 py-3 text-left text-sm font-medium text-[#171717] transition-colors hover:border-[#123C30]/35 hover:bg-[#FCFDFB] focus-visible:outline-2 focus-visible:outline-[#123C30] disabled:opacity-50"
                >
                  <span className="truncate">{item.label}</span>
                  <ArrowRight
                    className="size-4 shrink-0 text-[#6B7280]"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* ACTIVE CONVERSATION STATE — Independently Scrollable Thread + Pinned Composer */
        <>
          <div
            ref={scrollContainerRef}
            onScroll={handleThreadScroll}
            className="lumora-chat-scroll flex-1 overflow-y-auto overflow-x-hidden"
          >
            <div className="mx-auto w-full max-w-[800px] space-y-7 pb-8 pt-5">
              {messages.map((msg, msgIndex) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[82%] break-words whitespace-pre-wrap rounded-[14px] bg-[#ECEFE9] px-4 py-2.5 text-[15px] leading-[1.7] text-[#171717]">
                        {msg.content}
                      </div>
                    </div>
                  );
                }

                const draft = msg.draft ?? null;
                const draftSections = draft ? getDraftSections(draft) : [];
                const isExpanded = Boolean(expandedDraftIds[msg.id]);
                const isSavedAfterApply =
                  msg.draftStatus === "applied" &&
                  Boolean(appliedWhileDirty[msg.id]) &&
                  !dirty;
                const canRegenerate =
                  !msg.streaming &&
                  !msg.isError &&
                  msgIndex > 0 &&
                  messages[msgIndex - 1]?.role === "user";

                return (
                  <div
                    key={msg.id}
                    className="flex items-start gap-3.5"
                  >
                    <div className="mt-1 shrink-0">
                      <LumoraSymbol size={24} />
                    </div>

                    <div className="min-w-0 flex-1 space-y-3">
                      {msg.streaming && !msg.content ? (
                        <div
                          role="status"
                          className="flex items-center gap-2 py-1 text-sm text-[#6B7280]"
                        >
                          <span className="inline-block size-1.5 rounded-full bg-[#123C30] motion-safe:animate-pulse" />
                          <span>Menyusun respons...</span>
                        </div>
                      ) : msg.isError ? (
                        <div
                          role="alert"
                          className="flex flex-col gap-2.5 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-start gap-2">
                            <AlertCircle
                              className="mt-0.5 size-4 shrink-0 text-red-600"
                              aria-hidden="true"
                            />
                            <span className="break-words">{msg.content}</span>
                          </div>
                          {msg.retryPrompt ? (
                            <button
                              type="button"
                              disabled={generating || disabled}
                              onClick={() => {
                                if (msg.retryPrompt) {
                                  handleRetry(msg.id, msg.retryPrompt);
                                }
                              }}
                              className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-white px-3 text-xs font-medium text-red-800 transition-colors hover:bg-red-50 disabled:opacity-50"
                            >
                              Coba lagi
                            </button>
                          ) : null}
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0">
                            <AiMarkdown content={msg.content} />
                          </div>

                          {/* Lightweight Assistant Message Actions (Copy & Regenerate) */}
                          {!msg.streaming && msg.content.trim() ? (
                            <div className="flex items-center gap-1 pt-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyMessage(msg.id, msg.content)
                                }
                                aria-label={
                                  copiedId === msg.id
                                    ? "Respons disalin"
                                    : "Salin respons"
                                }
                                title={
                                  copiedId === msg.id
                                    ? "Disalin"
                                    : "Salin respons"
                                }
                                className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-[#6B7280] transition-colors hover:bg-[#ECEFE9]/80 hover:text-[#171717] focus-visible:outline-2 focus-visible:outline-[#123C30]"
                              >
                                {copiedId === msg.id ? (
                                  <>
                                    <Check
                                      className="size-3.5 text-[#123C30]"
                                      aria-hidden="true"
                                    />
                                    <span className="text-[#123C30]">Disalin</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="size-3.5" aria-hidden="true" />
                                    <span className="sr-only sm:not-sr-only">Salin</span>
                                  </>
                                )}
                              </button>

                              {canRegenerate ? (
                                <button
                                  type="button"
                                  disabled={generating || disabled}
                                  onClick={() => handleRegenerate(msg.id)}
                                  aria-label="Buat ulang respons"
                                  title="Buat ulang respons"
                                  className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-[#6B7280] transition-colors hover:bg-[#ECEFE9]/80 hover:text-[#171717] focus-visible:outline-2 focus-visible:outline-[#123C30] disabled:opacity-50"
                                >
                                  <RefreshCw
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                  <span className="sr-only sm:not-sr-only">
                                    Buat ulang
                                  </span>
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </>
                      )}

                      {/* Inline Structured Draft Component — ONLY when actual draft exists */}
                      {draft ? (
                        <div className="rounded-xl border border-[#E4E7E5] bg-white p-4">
                          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E4E7E5] pb-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <BookOpen
                                  className="size-4 shrink-0 text-[#123C30]"
                                  aria-hidden="true"
                                />
                                <p className="text-sm font-semibold text-[#171717]">
                                  Draf Terstruktur Siap Ditinjau
                                </p>
                              </div>
                              {draftSections.length > 0 ? (
                                <p className="mt-1 text-xs text-[#6B7280]">
                                  Bagian terkait: {draftSections.join(", ")}
                                </p>
                              ) : null}
                            </div>

                            {/* Clear distinction: generated vs applied vs saved */}
                            <span
                              className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium ${
                                isSavedAfterApply
                                  ? "bg-[#EDF4EE] text-[#123C30]"
                                  : msg.draftStatus === "applied"
                                    ? "bg-[#F7F8F5] text-[#123C30]"
                                    : "bg-[#F7F8F5] text-[#6B7280]"
                              }`}
                            >
                              {isSavedAfterApply
                                ? "Tersimpan di profil"
                                : msg.draftStatus === "applied"
                                  ? "Diterapkan (belum disimpan)"
                                  : msg.draftStatus === "dismissed"
                                    ? "Diabaikan"
                                    : "Draf dibuat"}
                            </span>
                          </div>

                          {/* Concise summary of actual generated content */}
                          <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2.5 text-[13px] sm:grid-cols-2">
                            <div>
                              <dt className="text-xs text-[#6B7280]">
                                Profil Bisnis
                              </dt>
                              <dd className="mt-0.5 text-[#171717]">
                                {[
                                  draft.name || activeName,
                                  draft.category,
                                  draft.location,
                                  draft.foundedYear
                                    ? `Sejak ${draft.foundedYear}`
                                    : "",
                                ]
                                  .filter(Boolean)
                                  .join(" · ") || "Sesuai profil saat ini"}
                              </dd>
                            </div>

                            <div>
                              <dt className="text-xs text-[#6B7280]">
                                Pemilik Usaha
                              </dt>
                              <dd className="mt-0.5 text-[#171717]">
                                {[draft.owner.name, draft.owner.role]
                                  .filter(Boolean)
                                  .join(" · ") || "Sesuai profil saat ini"}
                              </dd>
                            </div>

                            <div>
                              <dt className="text-xs text-[#6B7280]">
                                Cerita &amp; Tonggak Perjalanan
                              </dt>
                              <dd className="mt-0.5 tabular-nums text-[#171717]">
                                {draft.milestones.length > 0
                                  ? `${draft.milestones.length} tonggak (${draft.milestones.map((m) => m.year).join(", ")})`
                                  : draft.story
                                    ? "Narasi cerita usaha siap diisi"
                                    : "Tidak ada perubahan"}
                              </dd>
                            </div>

                            <div>
                              <dt className="text-xs text-[#6B7280]">
                                Business Model Canvas
                              </dt>
                              <dd className="mt-0.5 tabular-nums text-[#171717]">
                                {draft.bmc.length > 0
                                  ? `${draft.bmc.length} blok BMC siap diisi`
                                  : "Tidak ada perubahan"}
                              </dd>
                            </div>

                            {draft.seeking.length > 0 || draft.seekingObjective ? (
                              <div className="sm:col-span-2">
                                <dt className="text-xs text-[#6B7280]">
                                  Peluang Kemitraan
                                </dt>
                                <dd className="mt-0.5 text-[#171717]">
                                  {draft.seeking.join(", ")}
                                  {draft.seekingObjective
                                    ? `${draft.seeking.length > 0 ? " · " : ""}${draft.seekingObjective}`
                                    : ""}
                                </dd>
                              </div>
                            ) : null}
                          </dl>

                          {/* Expandable full draft details */}
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDraftIds((prev) => ({
                                ...prev,
                                [msg.id]: !prev[msg.id],
                              }))
                            }
                            className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#123C30] hover:underline"
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="size-3.5" aria-hidden="true" />
                                <span>Sembunyikan rincian draf</span>
                              </>
                            ) : (
                              <>
                                <ChevronDown className="size-3.5" aria-hidden="true" />
                                <span>Lihat rincian draf</span>
                              </>
                            )}
                          </button>

                          {isExpanded ? (
                            <div className="mt-3 space-y-3 border-t border-[#E4E7E5] pt-3 text-[13px]">
                              {draft.description ? (
                                <div>
                                  <p className="text-xs font-medium text-[#6B7280]">
                                    Deskripsi Singkat
                                  </p>
                                  <p className="mt-0.5 leading-relaxed text-[#171717]">
                                    {draft.description}
                                  </p>
                                </div>
                              ) : null}

                              {draft.bmc.length > 0 ? (
                                <div>
                                  <p className="text-xs font-medium text-[#6B7280]">
                                    Blok Business Model Canvas
                                  </p>
                                  <ul className="mt-1 space-y-1 text-[#171717]">
                                    {draft.bmc.map((item, idx) => (
                                      <li key={`${item.label}-${idx}`}>
                                        <span className="font-medium">
                                          {item.label}:
                                        </span>{" "}
                                        <span className="text-[#6B7280]">
                                          {item.value}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              ) : null}

                              {draft.suggestions.length > 0 ? (
                                <div>
                                  <p className="text-xs font-medium text-[#6B7280]">
                                    Informasi yang perlu dilengkapi
                                  </p>
                                  <ul className="mt-1 list-disc space-y-1 pl-4 text-[#6B7280]">
                                    {draft.suggestions.map((s, idx) => (
                                      <li key={idx}>{s}</li>
                                    ))}
                                  </ul>
                                </div>
                              ) : null}
                            </div>
                          ) : null}

                          {/* Draft Actions — Never auto-applied */}
                          {msg.draftStatus === "generated" ? (
                            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E4E7E5] pt-3">
                              <button
                                type="button"
                                disabled={disabled}
                                onClick={() => handleApplyDraft(msg.id, draft)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#123C30] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#0D2E25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30] disabled:opacity-50"
                              >
                                <Check className="size-4" aria-hidden="true" />
                                <span>Terapkan ke form</span>
                              </button>
                              <button
                                type="button"
                                disabled={disabled}
                                onClick={() => handleDismissDraft(msg.id)}
                                className="inline-flex h-9 items-center rounded-lg border border-[#E4E7E5] bg-white px-3 text-sm font-medium text-[#6B7280] transition-colors hover:text-[#171717] disabled:opacity-50"
                              >
                                Abaikan
                              </button>
                            </div>
                          ) : msg.draftStatus === "applied" && onNavigateView ? (
                            <div className="mt-3 space-y-2 border-t border-[#E4E7E5] pt-3">
                              <p className="text-xs text-[#6B7280]">
                                {isSavedAfterApply
                                  ? "Perubahan profil telah tersimpan."
                                  : "Draf masuk ke form sementara. Buka tiap bagian berikut untuk meninjau lalu klik Simpan:"}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {SUPPORTED_SECTIONS.map((sec) => (
                                  <button
                                    key={sec.view}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => onNavigateView(sec.view)}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E4E7E5] bg-[#F7F8F5] px-2.5 text-xs font-medium text-[#171717] transition-colors hover:border-[#123C30]/35 hover:text-[#123C30]"
                                  >
                                    <span>{sec.label}</span>
                                    <ArrowRight
                                      className="size-3 text-[#6B7280]"
                                      aria-hidden="true"
                                    />
                                  </button>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom-Aligned Sticky Composer */}
          <div className="mx-auto w-full max-w-[800px] shrink-0 pb-2 pt-3">
            {composerBox}
          </div>
        </>
      )}
    </div>
  );
}
