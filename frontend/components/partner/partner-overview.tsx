"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CollaborationModal } from "@/components/collaboration/collaboration-modal";
import {
  fetchCollaborationHistory,
  fetchCollaborationHistoryStats,
} from "@/lib/api";
import type { Business } from "@/types/business";
import type {
  CollaborationHistoryStats,
  CollaborationRequest,
  CollaborationStatus,
} from "@/types/collaboration";
import type {
  BusinessMatchList,
  PartnerDashboardView,
  PartnerPreferences,
  PartnerProfile,
} from "@/types/partner";
import type { User } from "@/types/user";
import {
  PartnerCollaborationOverview,
  PartnerMatchingSection,
  PartnerSavedListSection,
} from "./partner-overview-sections";

const STATUS_PRIORITY: Record<CollaborationStatus, number> = {
  pending: 0,
  in_progress: 1,
  accepted: 2,
  completed: 3,
  rejected: 4,
  withdrawn: 5,
  cancelled: 6,
  expired: 7,
};

export function PartnerOverview({
  user,
  profile,
  preferences,
  bookmarks,
  matches,
  matchesLoading = false,
  matchesError = null,
  onRetryMatches,
  onNavigate,
  onOpenConversation,
  onToggleBookmark,
  pendingSlug,
}: {
  user: User;
  profile: PartnerProfile;
  preferences: PartnerPreferences;
  bookmarks: Business[];
  matches?: BusinessMatchList;
  matchesLoading?: boolean;
  matchesError?: string | null;
  onRetryMatches?: () => void;
  onNavigate: (view: PartnerDashboardView) => void;
  onOpenConversation: (conversationId?: string) => void;
  onToggleBookmark: (slug: string) => Promise<void>;
  pendingSlug: string | null;
}) {
  const completeness = Math.min(100, Math.max(0, profile.completeness || 0));
  const isProfileComplete = completeness >= 80;
  const savedSlugs = useMemo(
    () => new Set(bookmarks.map((b) => b.slug)),
    [bookmarks],
  );
  const matchedItems = matches?.items || [];
  const hasPreferences = preferences.hasPreferences;

  const [collabModalOpen, setCollabModalOpen] = useState(false);
  const [selectedBiz, setSelectedBiz] = useState<Business | null>(null);
  const [collabStats, setCollabStats] =
    useState<CollaborationHistoryStats | null>(null);
  const [collabItems, setCollabItems] = useState<CollaborationRequest[]>([]);
  const [collabLoading, setCollabLoading] = useState(true);
  const [collabError, setCollabError] = useState<string | null>(null);

  const loadCollaborations = useCallback(async () => {
    setCollabLoading(true);
    setCollabError(null);
    const [statsRes, historyRes] = await Promise.all([
      fetchCollaborationHistoryStats(),
      fetchCollaborationHistory({ limit: 10 }),
    ]);

    if (statsRes.ok && statsRes.stats) {
      setCollabStats(statsRes.stats);
    } else {
      setCollabStats(null);
    }

    if (historyRes.ok && historyRes.data) {
      setCollabItems(historyRes.data.items);
    } else {
      setCollabItems([]);
    }

    if (!statsRes.ok && !historyRes.ok) {
      setCollabError(
        historyRes.error ||
          statsRes.error ||
          "Data kolaborasi belum dapat dimuat.",
      );
    }

    setCollabLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchCollaborationHistoryStats(),
      fetchCollaborationHistory({ limit: 10 }),
    ]).then(([statsRes, historyRes]) => {
      if (!active) return;
      if (statsRes.ok && statsRes.stats) {
        setCollabStats(statsRes.stats);
      } else {
        setCollabStats(null);
      }
      if (historyRes.ok && historyRes.data) {
        setCollabItems(historyRes.data.items);
      } else {
        setCollabItems([]);
      }
      if (!statsRes.ok && !historyRes.ok) {
        setCollabError(
          historyRes.error ||
            statsRes.error ||
            "Data kolaborasi belum dapat dimuat.",
        );
      }
      setCollabLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Prioritize pending responses and ongoing collaborations at the top
  const prioritizedCollaborations = useMemo(() => {
    return [...collabItems]
      .sort((a, b) => {
        const diff =
          (STATUS_PRIORITY[a.status] ?? 99) -
          (STATUS_PRIORITY[b.status] ?? 99);
        if (diff !== 0) return diff;
        return (
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
      })
      .slice(0, 5);
  }, [collabItems]);

  const activeCollaborationsCount = collabStats
    ? collabStats.accepted + collabStats.inProgress
    : null;

  const activeCollaborationsMeta = useMemo(() => {
    if (!collabStats) {
      return collabError ? "Gagal memuat data" : "Disetujui & sedang berlangsung";
    }
    if (collabStats.inProgress > 0 && collabStats.accepted > 0) {
      return `${collabStats.accepted} disetujui · ${collabStats.inProgress} berlangsung`;
    }
    if (collabStats.inProgress > 0) {
      return `${collabStats.inProgress} sedang berlangsung`;
    }
    if (collabStats.accepted > 0) {
      return `${collabStats.accepted} pengajuan disetujui`;
    }
    return "Belum ada kemitraan aktif";
  }, [collabStats, collabError]);

  const preferenceMeta = hasPreferences
    ? `${
        preferences.targetCategories.length > 0
          ? `${preferences.targetCategories.length} sektor`
          : "Semua sektor"
      } · ${preferences.searchRegion || "Seluruh Indonesia"}`
    : "Belum dikonfigurasi";

  const metrics = [
    {
      label: "Bisnis Tersimpan",
      value: bookmarks.length.toLocaleString("id-ID"),
      loading: false,
      isTextValue: false,
      meta:
        bookmarks.length > 0
          ? "Tersimpan di daftar evaluasi"
          : "Belum ada UMKM disimpan",
    },
    {
      label: "Menunggu Respons",
      value:
        collabStats !== null
          ? collabStats.pending.toLocaleString("id-ID")
          : null,
      loading: collabLoading,
      isTextValue: false,
      meta:
        collabStats !== null
          ? collabStats.pending > 0
            ? "Pengajuan perlu tindak lanjut"
            : "Tidak ada pengajuan tertunda"
          : collabError
            ? "Gagal memuat data"
            : "Status pengajuan kolaborasi",
    },
    {
      label: "Kemitraan Aktif",
      value:
        activeCollaborationsCount !== null
          ? activeCollaborationsCount.toLocaleString("id-ID")
          : null,
      loading: collabLoading,
      isTextValue: false,
      meta: activeCollaborationsMeta,
    },
    {
      label: "Preferensi Kemitraan",
      value: hasPreferences ? "Aktif" : "Belum diatur",
      loading: false,
      isTextValue: true,
      meta: preferenceMeta,
    },
  ];

  return (
    <div className="space-y-4">
      {/* 1. SIMPLE PAGE HEADER (NO CARD WRAPPER) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-[#172720] sm:text-[26px]">
            Dashboard Mitra
          </h1>
          <p className="mt-1 text-sm text-[#5C6B63]">
            Temukan dan kelola peluang kemitraan bisnis Anda.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => onNavigate("explore")}
          className="h-9 w-full shrink-0 rounded-lg bg-[#123C30] px-3.5 text-[13px] font-medium text-white hover:bg-[#0D2E25] sm:w-auto"
        >
          <Compass className="size-3.5" aria-hidden="true" />
          <span>Jelajahi UMKM</span>
        </Button>
      </div>

      {/* 2. COMPACT OVERVIEW METRIC CARDS */}
      <dl
        aria-label="Ringkasan Metrik Mitra"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {metrics.map((card) => (
          <div
            key={card.label}
            className="min-w-0 rounded-lg border border-[#E3E7E2] bg-white px-5 py-4"
          >
            <dt className="text-[13px] font-medium text-[#5C6B63]">
              {card.label}
            </dt>
            <div className="mt-2.5 flex items-baseline gap-2">
              {card.loading ? (
                <dd
                  aria-label="Memuat"
                  className="h-8 w-16 animate-pulse rounded bg-[#F1F4F0]"
                />
              ) : card.value !== null ? (
                <dd
                  className={
                    card.isTextValue
                      ? `text-xl font-semibold leading-tight tracking-tight ${
                          hasPreferences ? "text-[#123C30]" : "text-[#172720]"
                        }`
                      : "text-[28px] font-semibold leading-none tabular-nums tracking-tight text-[#172720] sm:text-[30px]"
                  }
                >
                  {card.value}
                </dd>
              ) : (
                <dd className="text-sm font-medium text-[#5C6B63]">
                  Belum tersedia
                </dd>
              )}
            </div>
            <p className="mt-2 truncate text-xs text-[#5C6B63]" title={card.meta}>
              {card.meta}
            </p>
          </div>
        ))}
      </dl>

      {/* Optional compact partner profile nudge only when profile is incomplete */}
      {!isProfileComplete ? (
        <div className="flex flex-col gap-3 rounded-lg border border-[#E3E7E2] bg-white px-5 py-3.5 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold text-[#172720]">
                Profil Mitra {completeness}%
              </span>
              <div
                aria-hidden="true"
                className="h-1.5 w-24 overflow-hidden rounded-full bg-[#EDF4EE]"
              >
                <div
                  className="h-full rounded-full bg-[#123C30] transition-all duration-300"
                  style={{ width: `${completeness}%` }}
                />
              </div>
            </div>
            <p className="text-[13px] text-[#5C6B63]">
              Lengkapi deskripsi dan kontak organisasi agar UMKM dapat mengenal profil Anda.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => onNavigate("profile")}
            className="h-8 shrink-0 rounded-lg border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
          >
            Lengkapi Profil
          </Button>
        </div>
      ) : null}

      {/* 3. SMART PARTNER MATCHING */}
      <PartnerMatchingSection
        hasPreferences={hasPreferences}
        items={matchedItems}
        loading={matchesLoading}
        error={matchesError}
        savedSlugs={savedSlugs}
        pendingSlug={pendingSlug}
        onNavigate={onNavigate}
        onToggleBookmark={onToggleBookmark}
        onRequestCollab={(biz) => {
          setSelectedBiz(biz);
          setCollabModalOpen(true);
        }}
        onRetry={onRetryMatches}
      />

      {/* 4. COLLABORATION OVERVIEW + COMPACT SAVED BUSINESSES */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-7">
          <PartnerCollaborationOverview
            currentUserId={user.id}
            items={prioritizedCollaborations}
            loading={collabLoading}
            error={collabError}
            onRetry={() => void loadCollaborations()}
            onNavigate={onNavigate}
            onOpenConversation={onOpenConversation}
          />
        </div>

        <div className="min-w-0 xl:col-span-5">
          <PartnerSavedListSection
            bookmarks={bookmarks}
            pendingSlug={pendingSlug}
            onNavigate={onNavigate}
            onToggleBookmark={onToggleBookmark}
          />
        </div>
      </div>

      {/* Collaboration Modal Dialog */}
      {selectedBiz ? (
        <CollaborationModal
          open={collabModalOpen}
          onOpenChange={(open) => {
            setCollabModalOpen(open);
            if (!open) {
              void loadCollaborations();
            }
          }}
          targetUser={{
            id: selectedBiz.id,
            name: selectedBiz.owner.name,
            role: "umkm",
          }}
          business={selectedBiz}
          currentUser={user}
        />
      ) : null}
    </div>
  );
}
