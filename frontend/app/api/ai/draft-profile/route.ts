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

const ALLOWED_SEEKING = [
  "Modal Ekspansi",
  "Mitra Distribusi",
  "Mitra Teknologi",
  "Mitra Pemasaran",
  "Mitra Peralatan",
  "Mentor Pendamping",
] as const;

const SYSTEM_INSTRUCTION = `Kamu adalah LUMORA AI, asisten bisnis cerdas untuk UMKM Indonesia pada platform LUMORA.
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
      role: typeof raw.owner?.role === "string" && raw.owner.role.trim()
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

  const message = (choices[0] as { message?: Record<string, unknown> })?.message;
  if (!message) return "";

  const content = message.content;
  if (typeof content === "string" && content.trim()) {
    return content;
  }
  if (Array.isArray(content)) {
    const joined = content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string") {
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
  return "";
}

function parseJsonObjectFromLLM(rawText: string): Partial<AIDraftProfile> | null {
  // Strip <think>...</think> blocks emitted by reasoning models
  const stripped = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const candidates: string[] = [];

  const fencedMatches = stripped.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi);
  for (const match of fencedMatches) {
    if (match[1]?.trim()) {
      candidates.push(match[1].trim());
    }
  }

  // Scan balanced top-level JSON objects so braces in prose don't break parsing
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

const CATEGORY_KEYWORDS: Array<{ category: BusinessCategory; keywords: string[] }> = [
  {
    category: "F&B",
    keywords: [
      "kopi", "kafe", "cafe", "kedai", "warung", "resto", "restoran", "kuliner",
      "makanan", "minuman", "kue", "bakery", "roti", "pastry", "sourdough",
      "brioche", "katering", "catering", "dapur", "sambal", "teh", "jus", "hampers",
    ],
  },
  {
    category: "Fashion",
    keywords: [
      "fashion", "busana", "baju", "pakaian", "hijab", "kain", "butik", "sepatu",
      "tas", "konveksi", "garmen", "tenun", "batik", "penjahit",
    ],
  },
  {
    category: "Kreatif",
    keywords: [
      "kreatif", "desain", "design", "kriya", "kerajinan", "seni", "musik",
      "video", "foto", "ilustrasi", "percetakan", "sablon", "studio", "kemasan",
    ],
  },
  {
    category: "Jasa",
    keywords: [
      "jasa", "servis", "service", "laundry", "konsultan", "konsultasi",
      "reparasi", "kursus", "pelatihan", "salon", "bengkel", "logistik", "ekspedisi",
    ],
  },
  {
    category: "Retail",
    keywords: [
      "retail", "toko", "grosir", "minimarket", "waralaba", "distributor",
      "pemasok", "supplier", "dagang",
    ],
  },
];

const SEEKING_KEYWORDS: Array<{ label: (typeof ALLOWED_SEEKING)[number]; keywords: string[] }> = [
  { label: "Modal Ekspansi", keywords: ["modal", "dana", "investor", "investasi", "pendanaan", "ekspansi"] },
  { label: "Mitra Distribusi", keywords: ["distribusi", "distributor", "reseller", "retail", "suplai", "rantai dingin", "kemitraan", "kolaborasi"] },
  { label: "Mitra Teknologi", keywords: ["teknologi", "digital", "aplikasi", "website", "sistem", "erp", "pos"] },
  { label: "Mitra Pemasaran", keywords: ["pemasaran", "marketing", "promosi", "ekspor", "branding", "pasar"] },
  { label: "Mitra Peralatan", keywords: ["peralatan", "alat", "mesin", "oven", "kendaraan", "cold storage"] },
  { label: "Mentor Pendamping", keywords: ["mentor", "pendampingan", "sertifikasi", "bpom", "halal", "bimbingan", "pelatihan"] },
];

function hasWord(text: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(text);
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractBusinessName(narrative: string): string {
  const patterns = [
    /^([A-Z][\w&'.-]*(?:\s+[A-Z][\w&'.-]*){0,4})\s+(?:adalah|merupakan)\s+/m,
    /(?:usaha|brand|bisnis|toko|kedai)\s+(?:kami\s+)?(?:bernama\s+)?([A-Z][\w&'.-]*(?:\s+[A-Z][\w&'.-]*){0,3})/,
    /Saat ini\s+([A-Z][\w&'.-]*(?:\s+[A-Z][\w&'.-]*){0,3})\s+sedang/,
  ];
  for (const pattern of patterns) {
    const match = narrative.match(pattern);
    if (match?.[1]) {
      const candidate = match[1].trim();
      if (candidate.length >= 3 && candidate.length <= 80) {
        return candidate;
      }
    }
  }
  return "";
}

function extractLocation(narrative: string): string {
  const match = narrative.match(
    /\bdi\s+([A-Z][\p{L}'’-]*(?:\s+[A-Z][\p{L}'’-]*){0,2}(?:,\s*[A-Z][\p{L}'’-]*(?:\s+[A-Z][\p{L}'’-]*){0,2})?)/u
  );
  return match?.[1]?.trim() ?? "";
}

function extractOwnerName(narrative: string): string {
  const match = narrative.match(
    /(?:didirikan|dibangun|dirintis|dikelola|dimiliki)\s+oleh\s+([A-Z][\p{L}'’-]*(?:\s+[A-Z][\p{L}'’-]*){0,3})|\boleh\s+([A-Z][\p{L}'’-]*(?:\s+[A-Z][\p{L}'’-]*){1,3})/u
  );
  return (match?.[1] || match?.[2] || "").trim();
}

function extractMilestones(sentences: string[]): BusinessMilestone[] {
  const currentYear = new Date().getFullYear();
  const byYear = new Map<number, BusinessMilestone>();

  for (let sIdx = 0; sIdx < sentences.length; sIdx += 1) {
    const sentence = sentences[sIdx];
    const isIntroDefinition = sIdx === 0 && /\b(?:adalah|merupakan)\b/i.test(sentence);
    const clauses = sentence.split(/,\s*(?=lalu\s+pada|kemudian\s+pada|dan\s+pada|serta\s+pada|tahun\s+\d{4})/i);
    for (const clause of clauses) {
      const yearMatch = clause.match(/\b((?:19|20)\d{2})\b/);
      if (!yearMatch) continue;
      const year = Number.parseInt(yearMatch[1], 10);
      if (year < 1900 || year > currentYear) continue;
      if (byYear.has(year) && isIntroDefinition) continue;

      const cleaned = clause
        .replace(/^(?:lalu|kemudian|dan|serta)\s+/i, "")
        .replace(/^(?:perjalanan\s+kami\s+)?(?:pada\s+)?(?:tahun\s+)?\d{4}[,:]?\s*/i, "")
        .trim();

      const words = cleaned.split(/\s+/).filter(Boolean);
      const titleBase = words.slice(0, 6).join(" ").replace(/[,.;:]+$/, "");
      const title = titleBase
        ? titleBase.charAt(0).toUpperCase() + titleBase.slice(1)
        : `Perkembangan Tahun ${year}`;

      // Prefer dedicated journey sentences over the opening intro sentence
      if (!byYear.has(year) || !isIntroDefinition) {
        byYear.set(year, {
          year,
          title,
          description: clause.trim(),
        });
      }
    }
  }

  return Array.from(byYear.values()).sort((a, b) => a.year - b.year);
}

function pickMatchingSentence(sentences: string[], keywords: string[]): string {
  const matched = sentences.filter((s) => keywords.some((kw) => hasWord(s, kw)));
  return matched.slice(0, 2).join(" ");
}

function buildFallbackDraft(narrative: string): Partial<AIDraftProfile> {
  const sentences = splitSentences(narrative);
  const name = extractBusinessName(narrative);
  const location = extractLocation(narrative);
  const ownerName = extractOwnerName(narrative);

  let category: BusinessCategory | "" = "";
  for (const group of CATEGORY_KEYWORDS) {
    if (group.keywords.some((kw) => hasWord(narrative, kw))) {
      category = group.category;
      break;
    }
  }

  const allYears = Array.from(narrative.matchAll(/\b((?:19|20)\d{2})\b/g))
    .map((m) => Number.parseInt(m[1], 10))
    .filter((y) => y >= 1900 && y <= new Date().getFullYear());
  const foundedYear = allYears.length > 0 ? Math.min(...allYears) : 0;

  const description = sentences.slice(0, 2).join(" ");
  const story = sentences.length > 2 ? sentences.slice(1).join(" ") : narrative;
  const milestones = extractMilestones(sentences);

  const seeking = SEEKING_KEYWORDS.filter((rule) =>
    rule.keywords.some((kw) => hasWord(narrative, kw))
  ).map((rule) => rule.label);

  const seekingObjective = pickMatchingSentence(sentences, [
    "mencari",
    "mitra",
    "kolaborasi",
    "ekspansi",
    "distribusi",
    "pendampingan",
    "sertifikasi",
  ]);

  const bmcCandidates: Array<{ label: string; value: string }> = [
    {
      label: "Mitra Utama",
      value:
        pickMatchingSentence(sentences, ["mitra", "kafe", "kedai kopi", "pemasok", "supplier", "bahan lokal", "distribusi"]) ||
        "Pemasok bahan baku lokal dan mitra distribusi terkait operasional usaha.",
    },
    {
      label: "Aktivitas Utama",
      value:
        pickMatchingSentence(sentences, ["memproduksi", "produksi", "memasok", "meluncurkan", "menjual", "layanan"]) ||
        description,
    },
    {
      label: "Sumber Daya Utama",
      value:
        pickMatchingSentence(sentences, ["bahan", "oven", "baker", "tim", "gerai", "dapur", "peralatan", "mesin", "tenaga"]) ||
        "Tim operasional, fasilitas produksi, dan bahan baku pilihan sesuai standar usaha.",
    },
    {
      label: "Proposisi Nilai",
      value:
        pickMatchingSentence(sentences, ["artisan", "organik", "tanpa pengawet", "rendah gula", "alami", "berkualitas", "unggulan", "unik"]) ||
        description,
    },
    {
      label: "Hubungan Pelanggan",
      value:
        pickMatchingSentence(sentences, ["pre-order", "whatsapp", "instagram", "b2b", "korporat", "hampers", "pelanggan"]) ||
        "Komunikasi langsung melalui kanal pemesanan dan layanan pelanggan yang responsif.",
    },
    {
      label: "Saluran",
      value:
        pickMatchingSentence(sentences, ["gerai", "whatsapp", "instagram", "antar instan", "online", "marketplace", "kafe", "toko"]) ||
        "Penjualan langsung dan kanal digital yang digunakan usaha saat ini.",
    },
    {
      label: "Segmen Pelanggan",
      value:
        pickMatchingSentence(sentences, ["pelanggan", "profesional", "keluarga", "kafe", "hotel", "b2b", "korporat", "konsumen"]) ||
        "Konsumen ritel dan mitra bisnis yang membutuhkan produk utama usaha.",
    },
    {
      label: "Struktur Biaya",
      value:
        pickMatchingSentence(sentences, ["biaya", "bahan baku", "tenaga", "utilitas", "kemasan", "operasional"]) ||
        "Pengadaan bahan baku, operasional produksi, tenaga kerja, dan kemasan.",
    },
    {
      label: "Sumber Pendapatan",
      value:
        pickMatchingSentence(sentences, ["pendapatan", "penjualan", "kontrak", "suplai", "hampers", "paket", "pesanan"]) ||
        "Penjualan langsung produk/layanan utama dan pesanan kemitraan bisnis.",
    },
  ];

  const bmc = bmcCandidates.filter((entry) => entry.value.trim().length > 0);

  const suggestions: string[] = [
    "Tinjau kembali setiap blok Business Model Canvas dan sesuaikan detail operasional dengan kondisi terbaru.",
    "Lengkapi foto produk, cover gerai, dan logo usaha pada menu Profil Bisnis agar tampilan publik semakin meyakinkan.",
    "Masukkan indikator pendapatan atau pertumbuhan secara manual di Profil Bisnis karena angka finansial tidak dibuat otomatis.",
  ];
  if (!name) suggestions.unshift("Isi nama resmi usaha pada menu Profil Bisnis.");
  if (!location) suggestions.unshift("Lengkapi lokasi kota dan provinsi usaha.");

  return {
    name,
    category,
    location,
    description,
    story,
    foundedYear,
    owner: {
      name: ownerName,
      role: ownerName ? "Pendiri" : "Pemilik Usaha",
      bio: ownerName
        ? `${ownerName} memimpin pengembangan ${name || "usaha ini"}${location ? ` di ${location}` : ""}${foundedYear ? ` sejak ${foundedYear}` : ""}.`
        : "",
    },
    milestones,
    bmc,
    seeking,
    seekingObjective,
    suggestions: suggestions.slice(0, 4),
  };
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
  if (bucket.count >= 20) {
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

  let body: { narrative?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "Format permintaan tidak valid." } },
      { status: 400 }
    );
  }

  const narrative = body?.narrative?.trim();
  if (!narrative || narrative.length < 20) {
    return NextResponse.json(
      { error: { code: "invalid_narrative", message: "Cerita usaha minimal 20 karakter." } },
      { status: 400 }
    );
  }

  if (narrative.length > 5000) {
    return NextResponse.json(
      { error: { code: "invalid_narrative", message: "Cerita usaha maksimal 5000 karakter." } },
      { status: 400 }
    );
  }

  const key = process.env.CHAT_AI_API_KEY?.trim();
  const base = (
    process.env.CHAT_AI_BASE_URL || "https://api.atria-asi.ai/v1"
  ).replace(/\/$/, "");
  const model = process.env.CHAT_AI_MODEL || "Atria-Dawn-Preview";

  if (key) {
    try {
      const upstream = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0.25,
          max_tokens: 2400,
          messages: [
            { role: "system", content: SYSTEM_INSTRUCTION },
            {
              role: "user",
              content: `Berikut narasi pemilik usaha:\n"""\n${narrative}\n"""`,
            },
          ],
        }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(35_000)]),
        cache: "no-store",
      });

      if (upstream.ok) {
        const data: unknown = await upstream.json();
        const rawContent = extractRawMessageText(data);
        const parsed = rawContent ? parseJsonObjectFromLLM(rawContent) : null;
        if (parsed) {
          const sanitized = sanitizeDraft(parsed);
          return NextResponse.json(sanitized, {
            headers: { "X-Lumora-AI-Source": "llm" },
          });
        }
        console.warn("AI draft provider returned non-JSON content; using structured fallback");
      } else {
        console.warn("AI draft provider failed; using structured fallback", {
          status: upstream.status,
          model,
        });
      }
    } catch (err) {
      console.warn("AI draft provider request error; using structured fallback", {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  } else {
    console.warn("CHAT_AI_API_KEY is unset; using structured fallback for draft-profile");
  }

  // Resilient structured extraction from the user's real narrative so drafting stays available
  const fallbackDraft = sanitizeDraft(buildFallbackDraft(narrative));
  return NextResponse.json(fallbackDraft, {
    headers: { "X-Lumora-AI-Source": "fallback" },
  });
}
