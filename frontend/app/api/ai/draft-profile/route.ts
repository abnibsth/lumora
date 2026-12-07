import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getMeApi } from "@/lib/api";
import {
  BUSINESS_CATEGORIES,
  type AIDraftProfile,
  type BmcEntry,
  type BusinessCategory,
  type BusinessMilestone,
} from "@/types/business";

export const runtime = "nodejs";
export const maxDuration = 60;

const draftBuckets = new Map<string, { count: number; expires: number }>();

type AssistantMode = "auto" | "chat" | "draft";

interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

interface ActiveBusinessContext {
  name?: string;
  category?: string;
  location?: string;
  foundedYear?: string;
  description?: string;
  story?: string;
  milestonesCount?: number;
  bmcCount?: number;
  seeking?: string;
  seekingObjective?: string;
}

const DRAFT_SYSTEM_INSTRUCTION = `Kamu adalah LUMORA AI, asisten bisnis cerdas untuk UMKM Indonesia pada platform LUMORA.
Tugas: Dari fakta dan narasi yang diberikan pemilik usaha, susun draf profil usaha terstruktur, perjalanan usaha (milestones), Business Model Canvas (BMC), serta kebutuhan kemitraan.

Keluarkan HANYA format JSON valid (tanpa penjelasan tambahan di luar JSON) dengan struktur persis berikut:
{
  "name": "Nama Usaha (hanya jika disebutkan di narasi, jangan mengarang)",
  "category": "F&B" | "Retail" | "Jasa" | "Kreatif" | "Fashion",
  "location": "Kota atau lokasi usaha",
  "description": "Deskripsi singkat usaha 1-3 kalimat padat dan menarik",
  "story": "Cerita inspiratif perjalanan dan latar belakang usaha",
  "foundedYear": 2020,
  "owner": {
    "name": "Nama pemilik jika disebutkan",
    "role": "Peran pemilik (misalnya: Pemilik, Pendiri, Direktur Kreatif)",
    "bio": "Bio singkat tentang dedikasi pemilik terhadap usahanya"
  },
  "milestones": [
    { "year": 2021, "title": "Judul tonggak pencapaian", "description": "Deskripsi singkat pencapaian" }
  ],
  "bmc": [
    { "label": "Mitra Utama", "value": "Ringkasan mitra" },
    { "label": "Aktivitas Utama", "value": "Ringkasan aktivitas" },
    { "label": "Sumber Daya Utama", "value": "Ringkasan sumber daya" },
    { "label": "Proposisi Nilai", "value": "Nilai unik produk/layanan" },
    { "label": "Hubungan Pelanggan", "value": "Pendekatan melayani pelanggan" },
    { "label": "Saluran", "value": "Saluran penjualan dan promosi" },
    { "label": "Segmen Pelanggan", "value": "Target pasar yang dilayani" },
    { "label": "Struktur Biaya", "value": "Komponen biaya operasional utama" },
    { "label": "Sumber Pendapatan", "value": "Cara usaha menghasilkan uang" }
  ],
  "seeking": ["Mitra Distribusi", "Mitra Pemasaran"],
  "seekingObjective": "Deskripsi terarah tentang kolaborasi atau kemitraan yang diharapkan",
  "suggestions": [
    "Saran 1 untuk melengkapi profil",
    "Saran 2 untuk mempertajam model bisnis"
  ]
}

Aturan Wajib:
1. Narasi pengguna adalah DATA fakta. JANGAN PERNAH mengarang angka finansial (omzet, laba, dividen, valuasi).
2. Field "category" WAJIB salah satu dari: "F&B", "Retail", "Jasa", "Kreatif", "Fashion". Pilih yang paling mendekati.
3. Field "seeking" hanya boleh menggunakan pilihan relevan: "Modal Ekspansi", "Mitra Distribusi", "Mitra Teknologi", "Mitra Pemasaran", "Mitra Peralatan", "Mentor Pendamping".
4. Label BMC harus menggunakan bahasa Indonesia baku seperti di atas.
5. "foundedYear" harus angka tahun (misal: 2021), atau 0 jika tidak ada di narasi.
6. Berikan 2-4 saran konstruktif pada array "suggestions".`;

function buildChatSystemInstruction(ctx?: ActiveBusinessContext): string {
  const summaryLines: string[] = [];
  if (ctx?.name) summaryLines.push(`- Nama usaha aktif: ${ctx.name}`);
  if (ctx?.category) summaryLines.push(`- Kategori: ${ctx.category}`);
  if (ctx?.location) summaryLines.push(`- Lokasi: ${ctx.location}`);
  if (ctx?.foundedYear) summaryLines.push(`- Tahun berdiri: ${ctx.foundedYear}`);
  if (ctx?.description) summaryLines.push(`- Deskripsi saat ini: ${ctx.description.slice(0, 220)}`);
  if (ctx?.story) summaryLines.push(`- Cuplikan cerita usaha: ${ctx.story.slice(0, 260)}`);
  if (typeof ctx?.milestonesCount === "number") {
    summaryLines.push(`- Jumlah milestone perjalanan terisi: ${ctx.milestonesCount}`);
  }
  if (typeof ctx?.bmcCount === "number") {
    summaryLines.push(`- Jumlah blok BMC terisi: ${ctx.bmcCount} dari 9`);
  }
  if (ctx?.seeking) summaryLines.push(`- Kemitraan yang dicari: ${ctx.seeking}`);
  if (ctx?.seekingObjective) {
    summaryLines.push(`- Tujuan kemitraan: ${ctx.seekingObjective.slice(0, 200)}`);
  }

  const contextBlock =
    summaryLines.length > 0
      ? `\nKonteks profil bisnis yang sedang dibuka pengguna:\n${summaryLines.join("\n")}\n`
      : "";

  return `Kamu adalah LUMORA AI, asisten bisnis interaktif di dalam dashboard UMKM LUMORA.
Tugasmu:
1. Menjawab pertanyaan pengguna secara ramah, ringkas, spesifik, dan praktis dalam bahasa Indonesia dengan mengikuti alur percakapan sebelumnya.
2. Membantu diskusi seputar profil bisnis, cerita usaha, Business Model Canvas (BMC), strategi pemasaran, operasional UMKM, serta persiapan kemitraan.
3. Jika pengguna meminta bantuan menyusun cerita usaha, BMC, atau profil bisnis, pandu mereka secara bertahap atau tanyakan fakta konkret yang dibutuhkan.
4. Jelaskan bahwa kamu tidak langsung mengubah atau menyimpan form tanpa konfirmasi tombol "Terapkan ke form".
5. Jangan pernah mengarang angka finansial (omzet, laba, valuasi). Gunakan struktur yang mudah dibaca: paragraf singkat, daftar poin (- atau 1.), dan penekanan seperlunya.
${contextBlock}`;
}

function sanitizeDraft(raw: Partial<AIDraftProfile>): AIDraftProfile {
  const currentYear = new Date().getFullYear();
  let category: BusinessCategory | "" = "";
  if (raw.category && BUSINESS_CATEGORIES.includes(raw.category as BusinessCategory)) {
    category = raw.category as BusinessCategory;
  }

  let year = 0;
  const parsedYear =
    typeof raw.foundedYear === "number"
      ? raw.foundedYear
      : typeof raw.foundedYear === "string"
        ? Number.parseInt(raw.foundedYear, 10)
        : 0;
  if (Number.isFinite(parsedYear) && parsedYear >= 1900 && parsedYear <= currentYear) {
    year = parsedYear;
  }

  const milestones: BusinessMilestone[] = Array.isArray(raw.milestones)
    ? raw.milestones
        .map((m) => {
          const mYear =
            typeof m?.year === "number"
              ? m.year
              : typeof m?.year === "string"
                ? Number.parseInt(m.year, 10)
                : currentYear;
          return {
            year:
              Number.isFinite(mYear) && mYear >= 1900 && mYear <= currentYear
                ? mYear
                : currentYear,
            title: typeof m?.title === "string" ? m.title.trim() : "",
            description: typeof m?.description === "string" ? m.description.trim() : "",
          };
        })
        .filter((m) => Boolean(m.title))
    : [];

  const bmc: BmcEntry[] = Array.isArray(raw.bmc)
    ? raw.bmc
        .map((b) => ({
          label: typeof b?.label === "string" ? b.label.trim() : "",
          value: typeof b?.value === "string" ? b.value.trim() : "",
        }))
        .filter((b) => Boolean(b.label && b.value))
    : [];

  const seeking = Array.isArray(raw.seeking)
    ? raw.seeking
        .filter((s): s is string => typeof s === "string" && Boolean(s.trim()))
        .map((s) => s.trim())
    : [];

  const suggestions = Array.isArray(raw.suggestions)
    ? raw.suggestions
        .filter((s): s is string => typeof s === "string" && Boolean(s.trim()))
        .map((s) => s.trim())
    : [];

  return {
    name: typeof raw.name === "string" ? raw.name.trim() : "",
    category,
    location: typeof raw.location === "string" ? raw.location.trim() : "",
    description: typeof raw.description === "string" ? raw.description.trim() : "",
    story: typeof raw.story === "string" ? raw.story.trim() : "",
    foundedYear: year,
    owner: {
      name: typeof raw.owner?.name === "string" ? raw.owner.name.trim() : "",
      role:
        typeof raw.owner?.role === "string" && raw.owner.role.trim()
          ? raw.owner.role.trim()
          : "Pemilik Usaha",
      bio: typeof raw.owner?.bio === "string" ? raw.owner.bio.trim() : "",
    },
    milestones,
    bmc,
    seeking,
    seekingObjective:
      typeof raw.seekingObjective === "string" ? raw.seekingObjective.trim() : "",
    suggestions:
      suggestions.length > 0
        ? suggestions
        : ["Periksa kembali kesesuaian cerita dan model bisnis sebelum menyimpan."],
  };
}

function extractRawMessageText(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return "";

  const first = choices[0] as {
    message?: Record<string, unknown>;
    text?: unknown;
  };
  const message = first?.message;

  if (message) {
    const content = message.content;
    if (typeof content === "string" && content.trim()) {
      return content;
    }
    if (Array.isArray(content)) {
      const joined = content
        .map((part) => {
          if (typeof part === "string") return part;
          if (
            part &&
            typeof part === "object" &&
            typeof (part as { text?: unknown }).text === "string"
          ) {
            return (part as { text: string }).text;
          }
          return "";
        })
        .join("\n")
        .trim();
      if (joined) return joined;
    }

    const reasoning = message.reasoning_content;
    if (typeof reasoning === "string" && reasoning.trim()) {
      return reasoning;
    }
  }

  if (typeof first?.text === "string" && first.text.trim()) {
    return first.text;
  }

  return "";
}

function stripThinking(rawText: string): string {
  return rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

function parseJsonObjectFromLLM(rawText: string): Partial<AIDraftProfile> | null {
  const stripped = stripThinking(rawText);
  const candidates: string[] = [];

  const fencedMatches = stripped.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi);
  for (const match of fencedMatches) {
    if (match[1]?.trim()) {
      candidates.push(match[1].trim());
    }
  }

  let depth = 0;
  let inString = false;
  let escapeNext = false;
  let start = -1;
  for (let i = 0; i < stripped.length; i += 1) {
    const ch = stripped[i];
    if (escapeNext) {
      escapeNext = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escapeNext = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === "{") {
      if (depth === 0) start = i;
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0 && start !== -1) {
        candidates.push(stripped.slice(start, i + 1));
        start = -1;
      }
    }
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const obj = parsed as Partial<AIDraftProfile>;
        if (
          "description" in obj ||
          "story" in obj ||
          "bmc" in obj ||
          "milestones" in obj ||
          "name" in obj
        ) {
          return obj;
        }
      }
    } catch {
      // Try next candidate
    }
  }

  return null;
}

function formatUpstreamError(status: number, model: string, detailText?: string): string {
  const cleanDetail = detailText
    ? detailText.replace(/\s+/g, " ").trim().slice(0, 140)
    : "";
  if (status === 401 || status === 403) {
    return `API key AI ditolak (HTTP ${status}). Periksa CHAT_AI_API_KEY di .env.local.`;
  }
  if (status === 404) {
    return `Endpoint atau model "${model}" tidak ditemukan (HTTP 404). Periksa CHAT_AI_BASE_URL dan CHAT_AI_MODEL di .env.local.`;
  }
  if (status === 429) {
    return "Kuota provider AI habis atau terlalu banyak permintaan (HTTP 429). Coba lagi sebentar lagi.";
  }
  if (status === 400 || status === 422) {
    return `Provider AI menolak permintaan untuk model "${model}" (HTTP ${status})${cleanDetail ? `: ${cleanDetail}` : "."}`;
  }
  return `Provider AI sedang bermasalah (HTTP ${status}). Silakan coba lagi sebentar lagi.`;
}

async function readErrorSnippet(res: Response): Promise<string> {
  try {
    const raw = await res.text();
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string }; message?: string };
      return parsed?.error?.message || parsed?.message || raw.slice(0, 200);
    } catch {
      return raw.slice(0, 200);
    }
  } catch {
    return "";
  }
}

function countBusinessFactSignals(text: string): number {
  let signals = 0;
  if (
    /\b(?:kopi|kafe|cafe|kedai|warung|resto|kuliner|makanan|minuman|kue|bakery|roti|pastry|fashion|baju|batik|hijab|kriya|kerajinan|jasa|laundry|konsultan|retail|toko|distributor)\b/i.test(
      text
    )
  ) {
    signals += 1;
  }
  if (/\b(?:19|20)\d{2}\b/.test(text)) signals += 1;
  if (/\bdi\s+[A-Z][\p{L}'’-]+/u.test(text)) signals += 1;
  if (
    /\b(?:memproduksi|menjual|melayani|pelanggan|pendapatan|biaya|gerai|didirikan|berdiri|perjalanan|produk|layanan)\b/i.test(
      text
    )
  ) {
    signals += 1;
  }
  if (/\b(?:mencari|mitra|distribusi|kemitraan|ekspansi|pendampingan|modal)\b/i.test(text)) {
    signals += 1;
  }
  return signals;
}

function isConversationalQuery(text: string): boolean {
  const trimmed = text.trim();
  const lower = trimmed.toLowerCase();

  if (trimmed.endsWith("?")) return true;

  const greetingOrQuestionStart =
    /^(?:apa|apakah|bagaimana|gimana|kenapa|mengapa|siapa|kapan|dimana|di mana|berapa|bisa|bisakah|boleh|tolong|coba|jelaskan|kasih|beri|berikan|halo|hai|hi|hello|selamat|terima kasih|makasih|oke|ok|jadi|terus|nah|cek|evaluasi|analisis|review|saran|rekomendasi|menurut|bantu)\b/i;
  if (greetingOrQuestionStart.test(lower)) return true;

  return false;
}

function resolveIntent(text: string, mode: AssistantMode): "answer" | "draft" {
  if (mode === "chat") return "answer";

  const factSignals = countBusinessFactSignals(text);
  const looksLikeQuestion = isConversationalQuery(text);
  const explicitDraftRequest =
    /\b(?:buatkan draf|buat draf|susun draf|isi form|generate draf|ekstrak cerita)\b/i.test(text);

  if (mode === "draft") {
    if (looksLikeQuestion && factSignals < 2 && text.length < 140) {
      return "answer";
    }
    if (factSignals === 0 && text.length < 60) {
      return "answer";
    }
    return "draft";
  }

  if (explicitDraftRequest && (factSignals >= 2 || text.length >= 120)) {
    return "draft";
  }
  if (looksLikeQuestion && factSignals < 3) {
    return "answer";
  }
  if (text.length >= 140 && factSignals >= 2 && !looksLikeQuestion) {
    return "draft";
  }
  return "answer";
}

function buildDraftSummaryReply(draft: AIDraftProfile): string {
  const parts: string[] = [];
  if (draft.name || draft.category || draft.location) {
    parts.push(
      `Profil Bisnis (${[draft.name, draft.category, draft.location].filter(Boolean).join(", ")})`
    );
  }
  if (draft.story || draft.milestones.length > 0) {
    parts.push(`Cerita Usaha & ${draft.milestones.length} tonggak perjalanan`);
  }
  if (draft.bmc.length > 0) {
    parts.push(`${draft.bmc.length} blok Business Model Canvas`);
  }
  if (draft.seeking.length > 0 || draft.seekingObjective) {
    parts.push("Peluang Kemitraan");
  }

  return [
    `Draf terstruktur telah disusun dari cerita usaha Anda mencakup: ${parts.join(", ")}.`,
    "Data ini belum dimasukkan ke form dan belum disimpan. Silakan tinjau ringkasannya di bawah lalu klik Terapkan ke form jika sudah sesuai.",
  ].join("\n\n");
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json(
      { error: { code: "forbidden", message: "Permintaan tidak diizinkan." } },
      { status: 403 }
    );
  }

  const cookieHeader = (await cookies()).toString();
  const user = await getMeApi(cookieHeader);
  if (!user) {
    return NextResponse.json(
      {
        error: {
          code: "unauthenticated",
          message: "Silakan masuk terlebih dahulu untuk menggunakan Lumora AI.",
        },
      },
      { status: 401 }
    );
  }

  const now = Date.now();
  for (const [id, b] of draftBuckets) {
    if (b.expires <= now) draftBuckets.delete(id);
  }
  const bucket = draftBuckets.get(user.id) ?? { count: 0, expires: now + 3_600_000 };
  if (bucket.count >= 40) {
    return NextResponse.json(
      {
        error: {
          code: "rate_limited",
          message: "Batas penggunaan AI per jam tercapai. Coba lagi nanti.",
        },
      },
      { status: 429 }
    );
  }
  bucket.count += 1;
  draftBuckets.set(user.id, bucket);

  const key = process.env.CHAT_AI_API_KEY?.trim();
  if (!key) {
    return NextResponse.json(
      {
        error: {
          code: "ai_unavailable",
          message:
            "AI belum dikonfigurasi. Pastikan CHAT_AI_API_KEY ada di frontend/.env.local lalu restart server Next.js.",
        },
      },
      { status: 503 }
    );
  }

  let body: {
    narrative?: string;
    mode?: AssistantMode;
    stream?: boolean;
    history?: ChatHistoryMessage[];
    businessContext?: ActiveBusinessContext;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "Format permintaan tidak valid." } },
      { status: 400 }
    );
  }

  const narrative = body?.narrative?.trim() ?? "";
  const mode: AssistantMode =
    body?.mode === "chat" || body?.mode === "draft" ? body.mode : "auto";

  if (narrative.length < 2) {
    return NextResponse.json(
      {
        error: {
          code: "invalid_narrative",
          message: "Tulis pertanyaan atau cerita usaha terlebih dahulu.",
        },
      },
      { status: 400 }
    );
  }

  if (narrative.length > 5000) {
    return NextResponse.json(
      {
        error: {
          code: "invalid_narrative",
          message: "Pesan maksimal 5000 karakter.",
        },
      },
      { status: 400 }
    );
  }

  const intent = resolveIntent(narrative, mode);
  const base = (
    process.env.CHAT_AI_BASE_URL || "https://api.atria-asi.ai/v1"
  ).replace(/\/$/, "");
  const model = process.env.CHAT_AI_MODEL?.trim() || "Atria-Dawn-Preview";

  // 1. Conversational Q&A / Consultation — Real LLM with genuine SSE streaming
  if (intent === "answer") {
    const safeHistory: ChatHistoryMessage[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (m): m is ChatHistoryMessage =>
              Boolean(m) &&
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string" &&
              Boolean(m.content.trim())
          )
          .slice(-10)
          .map((m) => ({ role: m.role, content: m.content.slice(0, 1500) }))
      : [];

    const messagesPayload = [
      { role: "system", content: buildChatSystemInstruction(body.businessContext) },
      ...safeHistory,
      { role: "user", content: narrative },
    ];

    const callChat = (useStream: boolean) =>
      fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          stream: useStream,
          max_tokens: 1400,
          messages: messagesPayload,
        }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(50_000)]),
        cache: "no-store",
      });

    try {
      const wantStream = body.stream === true;
      let upstream = await callChat(wantStream);

      // If provider rejects streaming parameter (400/422), retry once with non-streaming real LLM call
      if (!upstream.ok && wantStream && (upstream.status === 400 || upstream.status === 422)) {
        const firstErr = await readErrorSnippet(upstream);
        console.warn("AI provider rejected streaming; retrying non-stream", {
          status: upstream.status,
          model,
          detail: firstErr,
        });
        upstream = await callChat(false);
      }

      if (!upstream.ok) {
        const detail = await readErrorSnippet(upstream);
        console.error("Lumora AI chat upstream error", {
          status: upstream.status,
          base,
          model,
          detail,
        });
        return NextResponse.json(
          {
            error: {
              code: upstream.status === 429 ? "rate_limited" : "ai_unavailable",
              message: formatUpstreamError(upstream.status, model, detail),
            },
          },
          { status: upstream.status === 429 ? 429 : 502 }
        );
      }

      const contentType = upstream.headers.get("content-type") || "";
      if (wantStream && upstream.body && !contentType.includes("application/json")) {
        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        const encoder = new TextEncoder();

        const sseStream = new ReadableStream<Uint8Array>({
          async start(controller) {
            let buffer = "";
            let inThink = false;
            let pendingTag = "";
            let emittedAny = false;

            function emitText(rawChunk: string) {
              if (!rawChunk) return;
              let text = pendingTag + rawChunk;
              pendingTag = "";
              let out = "";

              while (text.length > 0) {
                if (inThink) {
                  const endIdx = text.toLowerCase().indexOf("</think>");
                  if (endIdx === -1) {
                    pendingTag = text.slice(-8);
                    text = "";
                  } else {
                    text = text.slice(endIdx + 8);
                    inThink = false;
                  }
                } else {
                  const startIdx = text.toLowerCase().indexOf("<think>");
                  if (startIdx === -1) {
                    const partial = text.lastIndexOf("<");
                    if (
                      partial !== -1 &&
                      text.length - partial < 7 &&
                      "<think>".startsWith(text.slice(partial).toLowerCase())
                    ) {
                      out += text.slice(0, partial);
                      pendingTag = text.slice(partial);
                    } else {
                      out += text;
                    }
                    text = "";
                  } else {
                    out += text.slice(0, startIdx);
                    text = text.slice(startIdx + 7);
                    inThink = true;
                  }
                }
              }

              if (out) {
                emittedAny = true;
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ type: "delta", text: out })}\n\n`)
                );
              }
            }

            function processLine(line: string) {
              if (!line.startsWith("data:")) return;
              const payload = line.slice(5).trim();
              if (!payload || payload === "[DONE]") return;
              try {
                const parsed = JSON.parse(payload) as {
                  error?: { message?: string };
                  choices?: Array<{
                    delta?: { content?: string };
                    message?: { content?: string };
                    text?: string;
                  }>;
                };
                if (parsed.error?.message) {
                  controller.enqueue(
                    encoder.encode(
                      `data: ${JSON.stringify({ type: "error", message: parsed.error.message })}\n\n`
                    )
                  );
                  return;
                }
                const choice = parsed?.choices?.[0];
                const delta =
                  choice?.delta?.content ?? choice?.message?.content ?? choice?.text;
                if (typeof delta === "string" && delta) {
                  emitText(delta);
                }
              } catch {
                // Ignore keep-alive comments or partial non-JSON lines
              }
            }

            try {
              while (true) {
                const { done, value } = await reader.read();
                buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop() ?? "";
                for (const line of lines) {
                  processLine(line.trimEnd());
                }
                if (done) {
                  if (buffer.trim()) processLine(buffer.trimEnd());
                  if (!inThink && pendingTag) {
                    emittedAny = true;
                    controller.enqueue(
                      encoder.encode(
                        `data: ${JSON.stringify({ type: "delta", text: pendingTag })}\n\n`
                      )
                    );
                  }
                  break;
                }
              }

              if (!emittedAny) {
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({
                      type: "error",
                      message: `Model AI (${model}) tidak mengirimkan isi jawaban. Coba lagi atau periksa model di .env.local.`,
                    })}\n\n`
                  )
                );
              } else {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`)
                );
              }
            } catch (streamErr) {
              if (!request.signal.aborted) {
                console.error("Lumora AI stream interrupted", {
                  error: streamErr instanceof Error ? streamErr.message : String(streamErr),
                });
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({
                      type: "error",
                      message: "Koneksi ke provider AI terputus saat streaming. Silakan coba lagi.",
                    })}\n\n`
                  )
                );
              }
            } finally {
              await reader.cancel().catch(() => {});
              reader.releaseLock();
              controller.close();
            }
          },
          cancel() {
            void reader.cancel().catch(() => {});
          },
        });

        return new Response(sseStream, {
          headers: {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-store, no-transform",
            "X-Accel-Buffering": "no",
            "X-Lumora-AI-Source": "llm-stream",
          },
        });
      }

      const data: unknown = await upstream.json();
      const reply = stripThinking(extractRawMessageText(data));
      if (!reply) {
        return NextResponse.json(
          {
            error: {
              code: "ai_unavailable",
              message: `Model AI (${model}) tidak mengembalikan teks jawaban. Silakan coba lagi.`,
            },
          },
          { status: 502 }
        );
      }

      return NextResponse.json(
        { responseType: "answer", reply, draft: null },
        { headers: { "X-Lumora-AI-Source": "llm" } }
      );
    } catch (err) {
      if (request.signal.aborted) {
        return new Response(null, { status: 499 });
      }
      const errMsg = err instanceof Error ? err.message : String(err);
      console.error("Lumora AI chat network/timeout error", { base, model, error: errMsg });
      return NextResponse.json(
        {
          error: {
            code: "ai_unavailable",
            message: `Gagal terhubung ke provider AI (${base}). Pastikan koneksi internet & CHAT_AI_BASE_URL benar.`,
          },
        },
        { status: 502 }
      );
    }
  }

  // 2. Structured Draft Generation — Real LLM only (no fake draft fallback)
  try {
    const upstream = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: 2400,
        messages: [
          { role: "system", content: DRAFT_SYSTEM_INSTRUCTION },
          {
            role: "user",
            content: `Berikut narasi pemilik usaha:\n"""\n${narrative}\n"""`,
          },
        ],
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(50_000)]),
      cache: "no-store",
    });

    if (!upstream.ok) {
      const detail = await readErrorSnippet(upstream);
      console.error("Lumora AI draft upstream error", {
        status: upstream.status,
        base,
        model,
        detail,
      });
      return NextResponse.json(
        {
          error: {
            code: upstream.status === 429 ? "rate_limited" : "ai_unavailable",
            message: formatUpstreamError(upstream.status, model, detail),
          },
        },
        { status: upstream.status === 429 ? 429 : 502 }
      );
    }

    const data: unknown = await upstream.json();
    const rawContent = extractRawMessageText(data);
    const parsed = rawContent ? parseJsonObjectFromLLM(rawContent) : null;

    if (!parsed) {
      const plainReply = stripThinking(rawContent);
      if (plainReply) {
        // Model responded conversationally instead of JSON — return its real answer honestly
        return NextResponse.json(
          { responseType: "answer", reply: plainReply, draft: null },
          { headers: { "X-Lumora-AI-Source": "llm" } }
        );
      }
      return NextResponse.json(
        {
          error: {
            code: "ai_unavailable",
            message: `Model AI (${model}) tidak mengembalikan draf JSON yang valid. Silakan coba lagi.`,
          },
        },
        { status: 502 }
      );
    }

    const sanitized = sanitizeDraft(parsed);
    return NextResponse.json(
      {
        responseType: "draft",
        reply: buildDraftSummaryReply(sanitized),
        draft: sanitized,
      },
      { headers: { "X-Lumora-AI-Source": "llm" } }
    );
  } catch (err) {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    const errMsg = err instanceof Error ? err.message : String(err);
    console.error("Lumora AI draft network/timeout error", { base, model, error: errMsg });
    return NextResponse.json(
      {
        error: {
          code: "ai_unavailable",
          message: `Gagal terhubung ke provider AI (${base}) saat menyusun draf. Coba lagi sebentar lagi.`,
        },
      },
      { status: 502 }
    );
  }
}
