"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, Check, Copy, RotateCcw, Square } from "lucide-react";
import { Reveal, StaggerContainer, StaggerItem } from "@/components/ui/section";
import { Container } from "@/components/ui/container";
import { AiMarkdown } from "@/components/dashboard/ai-markdown";
import { SECTION_IDS } from "@/lib/constants";
import type { HomepageContent } from "@/types/homepage";

const STARTER_PROMPTS = [
  "Ceritakan bisnis saya",
  "Buat Business Model Canvas",
  "Cari bisnis",
] as const;

type StarterPrompt = (typeof STARTER_PROMPTS)[number];

const AI_CAPABILITIES = [
  "Susun profil dan cerita usaha",
  "Kembangkan Business Model Canvas",
  "Persiapkan kebutuhan kemitraan",
] as const;

const DEFAULT_HEADING = "Asisten untuk mengembangkan bisnismu.";
const DEFAULT_DESCRIPTION =
  "Dari menyusun profil usaha, mengembangkan model bisnis, hingga mempersiapkan peluang kemitraan. Mulai dengan percakapan sederhana bersama Lumora AI.";
const DEFAULT_GUARDRAIL_TITLE = "Keputusan tetap ada di tanganmu.";
const DEFAULT_GUARDRAIL_DESCRIPTION =
  "Lumora AI membantu mengolah dan menyusun informasi usaha, tetapi tidak menentukan kelayakan bisnis atau memberikan rekomendasi investasi.";

function LumoraAssistantSymbol({ size = 24 }: { size?: number }) {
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

export function AiSection({ content }: { content?: HomepageContent["ai"] }) {
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState<
    { id: string; role: "user" | "assistant"; content: string }[]
  >([]);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottomRef = useRef(true);
  const copyTimerRef = useRef<number | null>(null);
  const msgSeqRef = useRef(0);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Auto-grow composer textarea cleanly up to 120px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input]);

  // Respect visitor reading position: only scroll when already near bottom
  useEffect(() => {
    const element = scrollRef.current;
    if (!element || !stickToBottomRef.current) return;
    element.scrollTop = element.scrollHeight;
  }, [messages, typing]);

  function handleScroll() {
    const element = scrollRef.current;
    if (!element) return;
    const distanceFromBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 72;
  }

  async function sendMessage(text: string) {
    if (controllerRef.current || !text.trim()) return;
    const trimmed = text.trim();
    const userMsg = {
      id: `u-${++msgSeqRef.current}`,
      role: "user" as const,
      content: trimmed,
    };
    const assistantId = `a-${++msgSeqRef.current}`;
    const nextHistory = [
      ...messages.filter((m) => m.content.trim()),
      userMsg,
    ].slice(-15);
    const apiMessages = nextHistory.map(({ role, content: msgContent }) => ({
      role,
      content: msgContent,
    }));

    const controller = new AbortController();
    controllerRef.current = controller;
    stickToBottomRef.current = true;

    setMessages([
      ...nextHistory,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setInput("");
    setError("");
    setTyping(true);

    let reply = "";
    let finished = false;

    function append(chunk: string) {
      if (finished) return;
      reply += chunk;
      // Stop long, exact repeated blocks; ordinary repeated words remain valid.
      const repetition = /([\s\S]{100,}?)\1/.exec(reply);
      if (repetition) {
        reply = reply.slice(0, repetition.index + repetition[1].length).trimEnd();
        finished = true;
      }
      if (reply.length >= 6000) {
        reply = reply.slice(0, 6000);
        finished = true;
      }
      setMessages([
        ...nextHistory,
        { id: assistantId, role: "assistant", content: reply },
      ]);
    }

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: apiMessages }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || "AI tidak dapat menjawab saat ini.");
      }
      if (response.headers.get("content-type")?.includes("application/json")) {
        const data = await response.json();
        const responseContent = data?.choices?.[0]?.message?.content;
        if (typeof responseContent === "string") append(responseContent);
      } else {
        if (!response.body) throw new Error("Tidak ada respons dari AI.");
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        function consume(line: string) {
          if (finished || !line.startsWith("data:")) return;
          const payload = line.slice(5).trim();
          if (!payload) return;
          if (payload === "[DONE]") {
            finished = true;
            return;
          }
          const data = JSON.parse(payload);
          if (data.error) {
            throw new Error("Provider AI mengalami kesalahan saat menjawab.");
          }
          const choice = data?.choices?.[0];
          const deltaContent = choice?.delta?.content;
          if (typeof deltaContent === "string") append(deltaContent);
          if (choice?.finish_reason) finished = true;
        }

        try {
          while (!finished) {
            const { done, value } = await reader.read();
            buffer += done
              ? decoder.decode()
              : decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            lines.forEach((line) => consume(line.trimEnd()));
            if (done) {
              if (buffer) consume(buffer.trimEnd());
              break;
            }
          }
        } finally {
          await reader.cancel().catch(() => {});
          reader.releaseLock();
          if (finished) controller.abort();
        }
      }
      if (!reply.trim()) {
        throw new Error("AI belum mengirim jawaban. Silakan coba lagi.");
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(
          cause instanceof Error
            ? cause.message
            : "Koneksi terputus. Coba lagi."
        );
      }
      if (!reply) setMessages(nextHistory);
    } finally {
      controllerRef.current = null;
      setTyping(false);
    }
  }

  function handleReset() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setMessages([]);
    setError("");
    setTyping(false);
    setInput("");
    textareaRef.current?.focus();
  }

  async function handleCopy(messageId: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(messageId);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId((prev) => (prev === messageId ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard permission errors cleanly
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage(input);
    }
  }

  const runPrompt = (prompt: StarterPrompt) => {
    void sendMessage(prompt);
  };

  const submitMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(input);
  };

  if (content && !content.visible) {
    return null;
  }

  const eyebrow = content?.eyebrow || "Lumora AI";
  const heading = content?.heading || DEFAULT_HEADING;
  const description = content?.description || DEFAULT_DESCRIPTION;
  const guardrailTitle = content?.guardrailTitle || DEFAULT_GUARDRAIL_TITLE;
  const guardrailDescription =
    content?.guardrailDescription || DEFAULT_GUARDRAIL_DESCRIPTION;

  const hasConversation = messages.length > 0;
  const canSend = !typing && Boolean(input.trim());

  return (
    <section id={SECTION_IDS.ai} className="home-ai">
      <Container className="max-w-[1200px]">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,42fr)_minmax(0,58fr)] lg:items-start lg:gap-14 xl:gap-16">
          {/* Left Column (~42%): Product Story, Capabilities & Guardrail */}
          <StaggerContainer className="min-w-0 lg:sticky lg:top-28" stagger={0.07}>
            <StaggerItem>
              <p className="text-[13px] font-medium text-[#6B7280]">{eyebrow}</p>
            </StaggerItem>

            <StaggerItem>
              <h2 className="mt-3 text-balance text-[#171717]">{heading}</h2>
            </StaggerItem>

            <StaggerItem>
              <p className="mt-5 max-w-lg text-[15.5px] font-normal leading-[1.7] text-[#52525B]">
                {description}
              </p>
            </StaggerItem>

            <StaggerItem>
              <ul className="mt-6 space-y-2.5">
                {AI_CAPABILITIES.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2.5 text-sm font-medium text-[#171717]"
                  >
                    <Check
                      className="size-4 shrink-0 text-[#123C30]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </StaggerItem>

            <StaggerItem>
              <div className="mt-8 border-t border-[#D8D8CF] pt-6">
                <p className="text-sm font-semibold text-[#171717]">
                  {guardrailTitle}
                </p>
                <p className="mt-1.5 text-[13.5px] leading-[1.65] text-[#6B7280]">
                  {guardrailDescription}
                </p>
              </div>
            </StaggerItem>
          </StaggerContainer>

          {/* Right Column (~58%): Compact Embedded Lumora AI Workspace */}
          <Reveal distance={24} scale={0.99} delay={0.06} className="min-w-0">
            <div className="flex h-[520px] flex-col overflow-hidden rounded-xl border border-[#E4E7E5] bg-white shadow-[0_1px_3px_rgba(18,60,48,0.05)] sm:h-[560px]">
              {/* Clean Header */}
              <div className="flex h-15 shrink-0 items-center justify-between gap-3 border-b border-[#E4E7E5] px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <LumoraAssistantSymbol size={24} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold leading-tight text-[#171717]">
                      Lumora AI
                    </p>
                    <p className="truncate text-xs text-[#6B7280]">
                      Asisten bisnis UMKM
                    </p>
                  </div>
                </div>

                {hasConversation ? (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[#E4E7E5] bg-white px-2.5 text-xs font-medium text-[#6B7280] transition-colors hover:text-[#171717] focus-visible:outline-2 focus-visible:outline-[#123C30]"
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    <span>Chat Baru</span>
                  </button>
                ) : null}
              </div>

              {/* Independently Scrollable Conversation Body */}
              <div
                ref={scrollRef}
                onScroll={handleScroll}
                className="lumora-chat-scroll flex-1 overflow-y-auto overflow-x-hidden px-5 py-5"
                role="log"
                aria-label="Percakapan Lumora AI"
                aria-live="polite"
                aria-busy={typing}
              >
                <div className="space-y-6">
                  {/* Initial Welcome + Contextual Starter Suggestions (initial state only) */}
                  {!hasConversation ? (
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 shrink-0">
                        <LumoraAssistantSymbol size={24} />
                      </div>
                      <div className="min-w-0 flex-1 space-y-4">
                        <p className="text-[15px] leading-[1.7] text-[#171717]">
                          Halo! Saya Lumora AI. Ceritakan usahamu atau tanyakan
                          bantuan yang kamu perlukan untuk menyusun profil,
                          Business Model Canvas, atau rencana kemitraan.
                        </p>

                        <div
                          className="flex flex-wrap gap-2"
                          aria-label="Saran pertanyaan"
                        >
                          {STARTER_PROMPTS.map((prompt, index) => (
                            <button
                              id={`ai-prompt-${index + 1}`}
                              key={prompt}
                              type="button"
                              onClick={() => runPrompt(prompt)}
                              disabled={typing}
                              className="inline-flex h-9 items-center rounded-lg border border-[#E4E7E5] bg-[#F7F8F5] px-3 text-[13px] font-medium text-[#171717] transition-colors hover:border-[#123C30]/40 hover:bg-white focus-visible:outline-2 focus-visible:outline-[#123C30] disabled:opacity-50"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* Active Messages */}
                  {messages.map((message, index) => {
                    if (message.role === "user") {
                      return (
                        <div key={message.id} className="flex justify-end">
                          <p className="max-w-[82%] break-words whitespace-pre-wrap rounded-xl bg-[#E9EFEB] px-4 py-2.5 text-[14.5px] leading-[1.65] text-[#171717]">
                            {message.content}
                          </p>
                        </div>
                      );
                    }

                    const isStreamingCurrent =
                      typing && index === messages.length - 1;

                    return (
                      <div
                        key={message.id}
                        className="flex items-start gap-3"
                      >
                        <div className="mt-0.5 shrink-0">
                          <LumoraAssistantSymbol size={24} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-2">
                          {isStreamingCurrent && !message.content ? (
                            <div
                              role="status"
                              className="flex items-center gap-2 py-0.5 text-sm text-[#6B7280]"
                            >
                              <span className="inline-block size-1.5 rounded-full bg-[#123C30] motion-safe:animate-pulse" />
                              <span>Menyusun jawaban...</span>
                            </div>
                          ) : (
                            <>
                              <AiMarkdown content={message.content} />
                              {!isStreamingCurrent && message.content.trim() ? (
                                <div className="pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleCopy(message.id, message.content)
                                    }
                                    aria-label={
                                      copiedId === message.id
                                        ? "Jawaban disalin"
                                        : "Salin jawaban"
                                    }
                                    title={
                                      copiedId === message.id
                                        ? "Disalin"
                                        : "Salin jawaban"
                                    }
                                    className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-[#6B7280] transition-colors hover:bg-[#F7F8F5] hover:text-[#171717] focus-visible:outline-2 focus-visible:outline-[#123C30]"
                                  >
                                    {copiedId === message.id ? (
                                      <>
                                        <Check
                                          className="size-3.5 text-[#123C30]"
                                          aria-hidden="true"
                                        />
                                        <span className="text-[#123C30]">
                                          Disalin
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy
                                          className="size-3.5"
                                          aria-hidden="true"
                                        />
                                        <span>Salin</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {error ? (
                    <p
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-sm text-red-800"
                    >
                      {error}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Anchored Bottom Composer */}
              <div className="shrink-0 border-t border-[#E4E7E5] bg-white px-4 pb-3.5 pt-3 sm:px-5">
                <form
                  onSubmit={submitMessage}
                  className="flex items-end gap-2 rounded-[10px] border border-[#E4E7E5] bg-white px-3.5 py-2 transition-colors focus-within:border-[#123C30] focus-within:ring-2 focus-within:ring-[#123C30]/10"
                >
                  <label htmlFor="lumora-chat-input" className="sr-only">
                    Tanyakan sesuatu tentang bisnismu
                  </label>
                  <textarea
                    ref={textareaRef}
                    id="lumora-chat-input"
                    rows={1}
                    maxLength={2000}
                    value={input}
                    disabled={typing}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Tanyakan sesuatu tentang bisnismu..."
                    className="max-h-[120px] min-h-[28px] min-w-0 flex-1 resize-none bg-transparent py-1 text-[14.5px] leading-[1.55] text-[#171717] placeholder:text-[#6B7280]/80 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  {typing ? (
                    <button
                      id="lumora-chat-stop"
                      type="button"
                      onClick={() => controllerRef.current?.abort()}
                      aria-label="Hentikan jawaban AI"
                      title="Hentikan jawaban"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-[#E4E7E5] bg-white text-[#171717] transition-colors hover:bg-[#F7F8F5] focus-visible:outline-2 focus-visible:outline-[#123C30]"
                    >
                      <Square className="size-3.5 fill-current" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      id="lumora-chat-send"
                      type="submit"
                      disabled={!canSend}
                      aria-label="Kirim pesan"
                      title="Kirim pesan (Enter)"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#123C30] text-white transition-colors hover:bg-[#0D2E25] focus-visible:outline-2 focus-visible:outline-[#123C30] disabled:cursor-not-allowed disabled:bg-[#E4E7E5] disabled:text-[#9CA3AF]"
                    >
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </form>

                <p className="mt-2 text-xs leading-relaxed text-[#6B7280]">
                  Jawaban AI bisa keliru. Periksa sebelum digunakan · Percakapan
                  tidak disimpan setelah halaman dimuat ulang.
                </p>
              </div>
            </div>

            {/* Organized Privacy & Usage Notice directly beneath chat container */}
            <p className="mt-3 px-1 text-xs leading-relaxed text-[#6B7280]">
              Pesan dikirim ke penyedia AI untuk menghasilkan jawaban. Hindari
              membagikan kata sandi atau informasi sensitif.
            </p>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
