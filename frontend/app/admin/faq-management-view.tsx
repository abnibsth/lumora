"use client";

import { useState, useMemo } from "react";
import { CircleHelp, Eye, LayoutList, X } from "lucide-react";
import { faqItems, type FaqItem } from "@/data/faq";
import { faqSection } from "@/data/landing";
import type { AdminOverview } from "@/lib/api";
import { Accordion } from "@/components/ui/accordion";
import {
  AdminDataTable,
  AdminDetailDrawer,
  AdminEmptyState,
  AdminFilterDropdown,
  AdminPageHeader,
  AdminSearchInput,
  AdminTableToolbar,
} from "@/components/admin";

export type FaqTopic =
  | "Platform & Model"
  | "Legalitas & Onboarding"
  | "Teknologi & AI"
  | "Investasi & Biaya";

export interface EnrichedFaqItem extends FaqItem {
  id: string;
  order: number;
  topic: FaqTopic;
  targetAudience: string;
}

export const ENRICHED_FAQ_ITEMS: EnrichedFaqItem[] = [
  {
    id: "faq-1",
    order: 1,
    question: faqItems[0]?.question || "Apa itu LUMORA?",
    answer: faqItems[0]?.answer || "",
    topic: "Platform & Model",
    targetAudience: "Pelaku UMKM, Calon Mitra, & Publik",
  },
  {
    id: "faq-2",
    order: 2,
    question:
      faqItems[1]?.question || "Apakah LUMORA platform crowdfunding?",
    answer: faqItems[1]?.answer || "",
    topic: "Platform & Model",
    targetAudience: "Calon Mitra & Pelaku Usaha",
  },
  {
    id: "faq-3",
    order: 3,
    question: faqItems[2]?.question || "Apakah UMKM harus berbadan hukum?",
    answer: faqItems[2]?.answer || "",
    topic: "Legalitas & Onboarding",
    targetAudience: "Usaha Mikro, Kecil, & Perorangan",
  },
  {
    id: "faq-4",
    order: 4,
    question: faqItems[3]?.question || "Apa fungsi AI di LUMORA?",
    answer: faqItems[3]?.answer || "",
    topic: "Teknologi & AI",
    targetAudience: "Pelaku UMKM",
  },
  {
    id: "faq-5",
    order: 5,
    question:
      faqItems[4]?.question ||
      "Apakah LUMORA menentukan bisnis yang layak diinvestasikan?",
    answer: faqItems[4]?.answer || "",
    topic: "Investasi & Biaya",
    targetAudience: "Calon Mitra & Publik",
  },
  {
    id: "faq-6",
    order: 6,
    question: faqItems[5]?.question || "Apakah menggunakan LUMORA gratis?",
    answer: faqItems[5]?.answer || "",
    topic: "Investasi & Biaya",
    targetAudience: "Semua Pengguna",
  },
];

const TOPIC_OPTIONS = [
  { value: "Semua", label: "Semua topik" },
  { value: "Platform & Model", label: "Platform & Model" },
  { value: "Legalitas & Onboarding", label: "Legalitas & Onboarding" },
  { value: "Teknologi & AI", label: "Teknologi & AI" },
  { value: "Investasi & Biaya", label: "Investasi & Biaya" },
];

interface FaqManagementViewProps {
  overview?: AdminOverview;
}

export default function FaqManagementView({
  overview,
}: FaqManagementViewProps = {}) {
  void overview;

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<string>("Semua");
  const [viewMode, setViewMode] = useState<"table" | "preview">("table");
  const [selectedFaq, setSelectedFaq] = useState<EnrichedFaqItem | null>(null);

  const filteredFaqs = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return ENRICHED_FAQ_ITEMS.filter((item) => {
      const matchesTopic =
        selectedTopic === "Semua" || item.topic === selectedTopic;
      const matchesSearch =
        !term ||
        item.question.toLowerCase().includes(term) ||
        item.answer.toLowerCase().includes(term) ||
        item.topic.toLowerCase().includes(term);
      return matchesTopic && matchesSearch;
    });
  }, [searchTerm, selectedTopic]);

  const accordionItems = useMemo(
    () =>
      filteredFaqs.map((faq) => ({
        question: faq.question,
        answer: faq.answer,
      })),
    [filteredFaqs],
  );

  const hasActiveFilters = Boolean(
    searchTerm.trim() || selectedTopic !== "Semua",
  );

  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedTopic("Semua");
  };

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="FAQ"
        description="Daftar pertanyaan dan jawaban yang ditampilkan pada halaman publik LUMORA."
        meta={
          <span className="tabular-nums">
            {ENRICHED_FAQ_ITEMS.length} pertanyaan · Baca-saja
          </span>
        }
      />

      <AdminTableToolbar
        actions={
          <div className="flex items-center gap-2">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#5C6B63] transition-colors hover:bg-[#EDF4EE] hover:text-[#172720]"
              >
                <X className="size-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            ) : null}

            <div
              role="group"
              aria-label="Mode tampilan FAQ"
              className="inline-flex rounded-lg border border-[#E3E7E2] bg-white p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                  viewMode === "table"
                    ? "bg-[#123C30] text-white"
                    : "text-[#5C6B63] hover:text-[#172720]"
                }`}
              >
                <LayoutList className="size-3.5" aria-hidden="true" />
                <span>Daftar</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("preview")}
                aria-pressed={viewMode === "preview"}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                  viewMode === "preview"
                    ? "bg-[#123C30] text-white"
                    : "text-[#5C6B63] hover:text-[#172720]"
                }`}
              >
                <Eye className="size-3.5" aria-hidden="true" />
                <span>Pratinjau Publik</span>
              </button>
            </div>
          </div>
        }
      >
        <AdminSearchInput
          id="admin-faq-search"
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder="Cari pertanyaan atau jawaban..."
        />

        <AdminFilterDropdown
          id="admin-faq-topic"
          label="Filter topik FAQ"
          value={selectedTopic}
          onChange={setSelectedTopic}
          options={TOPIC_OPTIONS}
        />
      </AdminTableToolbar>

      {filteredFaqs.length === 0 ? (
        <section className="rounded-lg border border-[#E3E7E2] bg-white">
          <AdminEmptyState
            icon={CircleHelp}
            title="Tidak ada pertanyaan yang cocok"
            description="Sesuaikan kata kunci pencarian atau pilih topik lain untuk menampilkan daftar FAQ."
            action={
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex h-9 items-center rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
              >
                Reset filter
              </button>
            }
          />
        </section>
      ) : viewMode === "table" ? (
        <AdminDataTable
          footer={
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6B63]">
              <span className="tabular-nums">
                Menampilkan {filteredFaqs.length} dari{" "}
                {ENRICHED_FAQ_ITEMS.length} pertanyaan
              </span>
              <span>
                Daftar FAQ saat ini bersifat baca-saja dan diperbarui melalui rilis konten.
              </span>
            </div>
          }
        >
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E3E7E2] bg-[#F7F8F5]/70 text-[11px] font-medium uppercase tracking-wider text-[#5C6B63]">
                <th scope="col" className="w-12 py-3 pl-5 pr-2">
                  No
                </th>
                <th scope="col" className="px-3 py-3">
                  Pertanyaan & Ringkasan Jawaban
                </th>
                <th scope="col" className="w-44 px-3 py-3">
                  Topik
                </th>
                <th scope="col" className="w-24 py-3 pl-3 pr-5 text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E7E2]">
              {filteredFaqs.map((item) => (
                <tr
                  key={item.id}
                  className="transition-colors hover:bg-[#F7F8F5]/70"
                >
                  <td className="py-3.5 pl-5 pr-2 text-xs tabular-nums text-[#5C6B63]">
                    {item.order}
                  </td>
                  <td className="px-3 py-3.5">
                    <p className="font-medium text-[#172720]">
                      {item.question}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#5C6B63]">
                      {item.answer}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3.5">
                    <span className="inline-flex rounded-md border border-[#E3E7E2] bg-[#F7F8F5] px-2 py-0.5 text-xs font-medium text-[#172720]">
                      {item.topic}
                    </span>
                  </td>
                  <td className="whitespace-nowrap py-3.5 pl-3 pr-5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedFaq(item)}
                      className="inline-flex h-8 items-center rounded-md border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                    >
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminDataTable>
      ) : (
        <section className="rounded-lg border border-[#E3E7E2] bg-white p-6">
          <div className="mx-auto max-w-3xl">
            <div className="mb-6 text-center">
              <h2 className="text-lg font-semibold tracking-tight text-[#172720]">
                {faqSection.heading}
              </h2>
              <p className="mt-1 text-sm text-[#5C6B63]">
                {faqSection.description}
              </p>
            </div>
            <Accordion items={accordionItems} />
          </div>
        </section>
      )}

      <AdminDetailDrawer
        open={Boolean(selectedFaq)}
        onOpenChange={(open) => {
          if (!open) setSelectedFaq(null);
        }}
        title={selectedFaq?.question || "Detail FAQ"}
        description={selectedFaq?.topic}
      >
        {selectedFaq ? (
          <div className="space-y-5 text-sm">
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C6B63]">
                Jawaban Lengkap
              </h3>
              <p className="text-[13px] leading-relaxed text-[#172720]">
                {selectedFaq.answer}
              </p>
            </div>

            <dl className="divide-y divide-[#E3E7E2] rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] text-xs">
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-[#5C6B63]">Topik</dt>
                <dd className="font-medium text-[#172720]">
                  {selectedFaq.topic}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-[#5C6B63]">Audiens Utama</dt>
                <dd className="font-medium text-[#172720]">
                  {selectedFaq.targetAudience}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-[#5C6B63]">Urutan Tampil</dt>
                <dd className="font-medium tabular-nums text-[#172720]">
                  #{selectedFaq.order}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
