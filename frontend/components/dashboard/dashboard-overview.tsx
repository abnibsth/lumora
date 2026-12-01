"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ImagePlus,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchBusinessAnalytics } from "@/lib/api";
import {
  buildLinearPath,
  formatAxisDateID,
  formatDateRangeID,
  formatFullDateID,
} from "@/lib/analytics-format";
import { completionFor, type EditorSection } from "@/lib/dashboard";
import type { BusinessAnalytics } from "@/types/analytics";
import type { OwnedBusiness } from "@/types/business";
import { DashboardOnboarding } from "./dashboard-onboarding";

function DeltaText({ value }: { value: number }) {
  if (value === 0) {
    return <span className="text-xs font-medium tabular-nums text-[#5C6B63]">0%</span>;
  }
  const positive = value > 0;
  return (
    <span
      className={`text-xs font-medium tabular-nums ${
        positive ? "text-emerald-700" : "text-rose-700"
      }`}
    >
      {positive ? `+${value}%` : `${value}%`}
    </span>
  );
}

export function DashboardOverview({
  name,
  total,
  profile,
  businesses,
  profilesError,
  onSelect,
  onCreate,
  onEdit,
  onAnalytics,
  onRetry,
  initialAnalytics = null,
  busy = false,
}: {
  name: string;
  total: number;
  savedCount?: number;
  profile: OwnedBusiness | null;
  businesses: OwnedBusiness[];
  profilesError?: string;
  bookmarksError?: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onEdit: (section: EditorSection, focusFieldId?: string) => void;
  onSaved?: () => void;
  onAnalytics?: () => void;
  onRetry: () => void;
  initialAnalytics?: BusinessAnalytics | null;
  busy?: boolean;
}) {
  const reduced = useReducedMotion();
  const completion = completionFor(profilesError ? null : profile);
  const isEmpty = !profilesError && total === 0;
  const displayName = name.trim();
  const isPublished = profile?.status === "published";
  const hasLogo = Boolean(profile?.logo?.trim());

  const [range, setRange] = useState<"7d" | "30d" | "90d">("30d");
  const [showChecklist, setShowChecklist] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [analytics, setAnalytics] = useState<BusinessAnalytics | null>(
    initialAnalytics && profile && initialAnalytics.businessId === profile.id
      ? initialAnalytics
      : null,
  );
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [analyticsNonce, setAnalyticsNonce] = useState(0);

  // Measure chart container width so the SVG fills 100% of card width without distortion
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [chartWidth, setChartWidth] = useState(720);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const updateWidth = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      if (next >= 280) setChartWidth(next);
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [profile?.id, isPublished]);

  useEffect(() => {
    if (!profile?.id || profilesError || profile.status !== "published") {
      setAnalytics(null);
      setAnalyticsError(null);
      setAnalyticsLoading(false);
      return;
    }

    if (
      initialAnalytics &&
      initialAnalytics.businessId === profile.id &&
      initialAnalytics.range === range &&
      analyticsNonce === 0
    ) {
      setAnalytics(initialAnalytics);
      setAnalyticsError(null);
      setAnalyticsLoading(false);
      return;
    }

    let active = true;
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    setHoveredIdx(null);

    fetchBusinessAnalytics(profile.id, range).then((res) => {
      if (!active) return;
      setAnalyticsLoading(false);
      if (res.ok && res.data) {
        setAnalytics(res.data);
      } else {
        setAnalytics(null);
        setAnalyticsError(res.error || "Data performa belum tersedia.");
      }
    });

    return () => {
      active = false;
    };
  }, [profile?.id, profile?.status, profilesError, range, analyticsNonce, initialAnalytics]);

  const activeAnalytics =
    analytics && profile && analytics.businessId === profile.id ? analytics : null;
  const summary = activeAnalytics?.summary;
  const timeSeries = useMemo(() => activeAnalytics?.timeSeries || [], [activeAnalytics]);
  const funnel = useMemo(() => activeAnalytics?.funnel || [], [activeAnalytics]);
  const trafficSources = useMemo(
    () => [...(activeAnalytics?.trafficSource || [])].sort((a, b) => b.count - a.count),
    [activeAnalytics],
  );

  // Responsive full-width linear SVG chart geometry
  const chartW = Math.max(chartWidth, 320);
  const chartH = 216;
  const padL = 36;
  const padR = 12;
  const padT = 10;
  const padB = 28;

  const yAxisMax = useMemo(() => {
    const rawMax = Math.max(
      ...timeSeries.map((pt) => Math.max(pt.views, pt.uniqueVisitors)),
      4,
    );
    const step = rawMax <= 10 ? 2 : rawMax <= 50 ? 10 : Math.ceil(rawMax / 4 / 10) * 10;
    return Math.ceil((rawMax * 1.15) / step) * step;
  }, [timeSeries]);

  const chartPts = useMemo(() => {
    if (timeSeries.length === 0) return [];
    const usableW = chartW - padL - padR;
    const usableH = chartH - padT - padB;
    const baseY = chartH - padB;
    return timeSeries.map((pt, idx) => {
      const x =
        timeSeries.length === 1
          ? padL + usableW / 2
          : padL + (idx / (timeSeries.length - 1)) * usableW;
      const yViews = baseY - (Math.max(0, pt.views) / yAxisMax) * usableH;
      const yUnique = baseY - (Math.max(0, pt.uniqueVisitors) / yAxisMax) * usableH;
      return { ...pt, x, yViews, yUnique };
    });
  }, [timeSeries, yAxisMax, chartW]);

  const viewsPath = useMemo(
    () => buildLinearPath(chartPts.map((p) => ({ x: p.x, y: p.yViews }))),
    [chartPts],
  );
  const uniquePath = useMemo(
    () => buildLinearPath(chartPts.map((p) => ({ x: p.x, y: p.yUnique }))),
    [chartPts],
  );
  const viewsArea = useMemo(() => {
    if (chartPts.length < 2) return "";
    const first = chartPts[0];
    const last = chartPts[chartPts.length - 1];
    const baseY = chartH - padB;
    return `${viewsPath} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
  }, [chartPts, viewsPath]);

  const xTickIndices = useMemo(() => {
    const len = chartPts.length;
    if (len === 0) return [];
    const maxTicks = chartW < 460 ? 3 : chartW < 680 ? 5 : 6;
    if (len <= maxTicks) return chartPts.map((_, i) => i);
    const step = (len - 1) / (maxTicks - 1);
    const set = new Set<number>();
    for (let i = 0; i < maxTicks; i++) {
      set.add(Math.round(i * step));
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [chartPts, chartW]);

  const funnelMaxCount = useMemo(() => {
    return Math.max(...funnel.map((s) => s.count), 0);
  }, [funnel]);

  const rangeLabel =
    range === "7d" ? "7 hari terakhir" : range === "90d" ? "90 hari terakhir" : "30 hari terakhir";

  const formattedDateSpan =
    formatDateRangeID(activeAnalytics?.startDate, activeAnalytics?.endDate) ??
    (timeSeries.length >= 2
      ? formatDateRangeID(timeSeries[0].date, timeSeries[timeSeries.length - 1].date)
      : null) ??
    rangeLabel;

  // State 1: Failed to load profiles
  if (profilesError) {
    return (
      <motion.section
        initial={reduced ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        aria-labelledby="workspace-welcome"
        className="mb-4"
      >
        <div
          role="alert"
          className="rounded-lg border border-[#E3E7E2] bg-white p-5 sm:p-6"
        >
          <h1
            id="workspace-welcome"
            className="text-2xl font-semibold tracking-tight text-[#172720]"
          >
            Profil belum dapat dimuat
          </h1>
          <p className="mt-1.5 text-sm text-[#5C6B63]">{profilesError}</p>
          <Button
            variant="outline"
            onClick={onRetry}
            disabled={busy}
            className="mt-4 h-9 rounded-lg border-[#E3E7E2] px-3.5 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
          >
            {busy ? "Memuat..." : "Coba lagi"}
          </Button>
        </div>
      </motion.section>
    );
  }

  // State 2: Account with no business profile yet
  if (isEmpty) {
    return (
      <motion.section
        initial={reduced ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        aria-labelledby="workspace-welcome"
        className="mb-4 space-y-4"
      >
        <div className="flex flex-col gap-4 rounded-lg border border-[#E3E7E2] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="min-w-0">
            <h1
              id="workspace-welcome"
              className="break-words text-2xl font-semibold tracking-tight text-[#172720] sm:text-[26px]"
            >
              Belum ada profil bisnis
            </h1>
            <p className="mt-1 max-w-xl text-sm text-[#5C6B63]">
              {displayName ? `${displayName}, mulai` : "Mulai"} susun profil usahamu agar calon mitra dapat mengenal produk, perjalanan, dan peluang kerja sama.
            </p>
          </div>
          <Button
            onClick={onCreate}
            disabled={busy}
            className="h-9 w-full shrink-0 rounded-lg bg-[#123C30] px-4 text-sm font-medium text-white hover:bg-[#0D2E25] sm:w-auto"
          >
            <Plus className="size-4" aria-hidden="true" />Buat profil</Button>
        </div>

        <DashboardOnboarding onCreate={onCreate} busy={busy} />
      </motion.section>
    );
  }

  // State 3: Profiles exist, but none resolved on this page
  if (!profile || !completion) {
    return (
      <motion.section
        initial={reduced ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.16 }}
        aria-labelledby="workspace-welcome"
        className="mb-4"
      >
        <div className="rounded-lg border border-[#E3E7E2] bg-white p-5 sm:p-6">
          <h1
            id="workspace-welcome"
            className="text-2xl font-semibold tracking-tight text-[#172720]"
          >
            Pilih profil untuk dikelola
          </h1>
          <p className="mt-1 text-sm text-[#5C6B63]">
            Tidak ada profil aktif pada halaman ini. Muat kembali daftar profil untuk melanjutkan.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={onRetry}
              className="h-9 rounded-lg border-[#E3E7E2] px-3.5 text-sm font-medium text-[#172720]"
            >
              Coba lagi
            </Button>
            <Button
              disabled={busy}
              onClick={onCreate}
              className="h-9 rounded-lg bg-[#123C30] px-3.5 text-sm font-medium text-white hover:bg-[#0D2E25]"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Buat profil baru</span>
            </Button>
          </div>
        </div>
      </motion.section>
    );
  }

  const missingChecks = completion.checks.filter((c) => !c.complete);
  const logoMissingItem = missingChecks.find((item) => item.label === "Logo usaha");
  const primaryMissingItem = logoMissingItem ?? missingChecks[0] ?? null;
  const primaryMissingFocusId =
    primaryMissingItem?.label === "Logo usaha"
      ? "profile-upload-logo"
      : primaryMissingItem?.label === "Gambar cover"
        ? "profile-upload-coverImage"
        : undefined;

  const kpiCards = [
    {
      label: "Tayangan Katalog",
      value: !isPublished
        ? null
        : summary
          ? summary.catalogImpressions.toLocaleString("id-ID")
          : null,
      delta: isPublished && summary ? summary.impressionsChange : null,
      meta: !isPublished
        ? "Tersedia setelah profil terbit"
        : analyticsError
          ? "Gagal memuat data"
          : "vs periode sebelumnya",
    },
    {
      label: "Kunjungan Profil",
      value: !isPublished
        ? null
        : summary
          ? summary.profileViews.toLocaleString("id-ID")
          : null,
      delta: isPublished && summary ? summary.viewsChange : null,
      meta: !isPublished
        ? "Tersedia setelah profil terbit"
        : summary
          ? `${summary.uniqueVisitors.toLocaleString("id-ID")} pengunjung unik`
          : analyticsError
            ? "Gagal memuat data"
            : `Periode ${rangeLabel}`,
    },
    {
      label: "Disimpan Calon Mitra",
      value: !isPublished
        ? null
        : summary
          ? summary.bookmarksCount.toLocaleString("id-ID")
          : null,
      delta: isPublished && summary ? summary.bookmarksChange : null,
      meta: !isPublished
        ? "Tersedia setelah profil terbit"
        : summary
          ? `${summary.contactClicks.toLocaleString("id-ID")} klik kontak`
          : analyticsError
            ? "Gagal memuat data"
            : "Disimpan ke daftar mitra",
    },
    {
      label: "Permintaan Kolaborasi",
      value: !isPublished
        ? null
        : summary
          ? summary.collabRequests.toLocaleString("id-ID")
          : null,
      delta: isPublished && summary ? summary.collabChange : null,
      meta: !isPublished
        ? "Tersedia setelah profil terbit"
        : analyticsError
          ? "Gagal memuat data"
          : "Proposal kemitraan masuk",
    },
  ];

  return (
    <motion.section
      initial={reduced ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      aria-labelledby="workspace-welcome"
      className="mb-4 space-y-4"
    >
      {/* 1. COMPACT PAGE HEADER — ACTIVE BUSINESS FOCUS */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1
              id="workspace-welcome"
              className="break-words text-2xl font-semibold tracking-tight text-[#172720] sm:text-[26px]"
            >
              {profile.name}
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                isPublished
                  ? "border-[#D1E3D5] bg-[#EDF4EE] text-[#123C30]"
                  : "border-[#E3E7E2] bg-white text-[#5C6B63]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${
                  isPublished ? "bg-[#123C30]" : "bg-[#9AA69F]"
                }`}
              />
              {isPublished ? "Terbit" : "Draft"}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#5C6B63]">
            <span>{profile.category}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              <span>{profile.location}</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {businesses.length > 1 ? (
            <div className="w-full min-w-0 sm:w-auto">
              <label htmlFor="overview-profile" className="sr-only">
                Pilih bisnis aktif
              </label>
              <select
                id="overview-profile"
                value={profile.id}
                disabled={busy}
                onChange={(event) => onSelect(event.target.value)}
                className="h-9 w-full min-w-0 max-w-full rounded-lg border border-[#E3E7E2] bg-white px-3 text-[13px] font-medium text-[#172720] focus:border-[#123C30] focus:outline-none sm:max-w-[220px]"
              >
                {businesses.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.status === "published" ? "Terbit" : "Draft"})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <Button
            type="button"
            disabled={busy}
            onClick={() => onEdit("identity")}
            className="h-9 flex-1 rounded-lg bg-[#123C30] px-3.5 text-[13px] font-medium text-white hover:bg-[#0D2E25] sm:flex-none"
          >
            <Pencil className="size-3.5" aria-hidden="true" />
            <span>{isPublished ? "Edit profil" : "Lanjutkan draft"}</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onCreate}
            className="h-9 rounded-lg border-[#E3E7E2] bg-white px-3 text-[13px] font-medium text-[#172720] hover:bg-[#EDF4EE]"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>Buat profil baru</span>
          </Button>
        </div>
      </div>

      {/* 2. FOUR DISTINCT BUSINESS PERFORMANCE KPI CARDS */}
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="min-w-0 rounded-lg border border-[#E3E7E2] bg-white px-5 py-4"
          >
            <dt className="text-[13px] font-medium text-[#5C6B63]">{card.label}</dt>
            <div className="mt-2.5 flex items-baseline justify-between gap-2">
              {card.value !== null ? (
                <dd className="text-[28px] font-semibold leading-none tabular-nums tracking-tight text-[#172720] sm:text-[30px]">
                  {card.value}
                </dd>
              ) : isPublished && analyticsLoading ? (
                <dd
                  aria-label="Memuat"
                  className="h-8 w-20 animate-pulse rounded bg-[#F1F4F0]"
                />
              ) : (
                <dd className="text-sm font-medium text-[#5C6B63]">
                  {!isPublished ? "—" : "Belum tersedia"}
                </dd>
              )}

              {card.delta !== null ? <DeltaText value={card.delta} /> : null}
            </div>
            <p className="mt-2 truncate text-xs text-[#5C6B63]" title={card.meta}>
              {card.meta}
            </p>
          </div>
        ))}
      </dl>

      {/* 3. COMPACT, ACTIONABLE PROFILE COMPLETION COMPONENT */}
      <div className="rounded-lg border border-[#E3E7E2] bg-white px-5 py-3.5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2.5">
              <span className="text-sm font-semibold text-[#172720]">
                Kelengkapan profil
              </span>
              <span className="text-[13px] font-semibold tabular-nums text-[#123C30]">
                {completion.percent}%
              </span>
              <div
                role="progressbar"
                aria-label={`Kelengkapan ${profile.name}`}
                aria-valuenow={completion.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuetext={`${completion.completed} dari ${completion.total} bagian lengkap`}
                className="h-1.5 w-24 overflow-hidden rounded-full bg-[#EDF4EE] sm:w-32"
              >
                <div
                  className="h-full rounded-full bg-[#123C30] transition-all duration-300"
                  style={{ width: `${completion.percent}%` }}
                />
              </div>
            </div>

            <p className="text-[13px] text-[#5C6B63]">
              {missingChecks.length === 0
                ? `${completion.completed} dari ${completion.total} bagian lengkap`
                : !hasLogo && missingChecks.length === 1
                  ? "Logo usaha belum ditambahkan"
                  : `Belum dilengkapi: ${missingChecks
                      .slice(0, 2)
                      .map((c) => c.label)
                      .join(", ")}${missingChecks.length > 2 ? ` +${missingChecks.length - 2} lainnya` : ""}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {primaryMissingItem ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() => onEdit(primaryMissingItem.key, primaryMissingFocusId)}
                className="h-8 rounded-lg bg-[#123C30] px-3 text-xs font-medium text-white hover:bg-[#0D2E25]"
              >
                {primaryMissingItem.label === "Logo usaha" ? (
                  <>
                    <ImagePlus className="size-3.5" aria-hidden="true" />
                    <span>Tambahkan logo usaha</span>
                  </>
                ) : (
                  <>
                    <Plus className="size-3.5" aria-hidden="true" />
                    <span>Lengkapi {primaryMissingItem.label}</span>
                  </>
                )}
              </Button>
            ) : null}

            <button
              type="button"
              aria-expanded={showChecklist}
              aria-controls="overview-completeness-detail"
              onClick={() => setShowChecklist((open) => !open)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#F7F8F5]"
            >
              <span>
                {showChecklist
                  ? "Tutup checklist"
                  : `Checklist (${completion.completed}/${completion.total})`}
              </span>
              <ChevronDown
                className={`size-3.5 text-[#5C6B63] transition-transform ${showChecklist ? "rotate-180" : ""}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Expandable 9-item Checklist */}
        {showChecklist ? (
          <div
            id="overview-completeness-detail"
            className="mt-3.5 border-t border-[#E3E7E2] pt-3"
          >
            <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
              {completion.checks.map((item) => {
                const focusId =
                  item.label === "Logo usaha"
                    ? "profile-upload-logo"
                    : item.label === "Gambar cover"
                      ? "profile-upload-coverImage"
                      : undefined;
                return (
                  <li key={item.label}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onEdit(item.key, focusId)}
                      className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] transition-colors hover:bg-[#F7F8F5] disabled:opacity-60"
                    >
                      <span
                        className={`flex size-4 shrink-0 items-center justify-center rounded-full ${
                          item.complete
                            ? "bg-[#EDF4EE] text-[#123C30]"
                            : "border border-[#C8D0C7] text-[#5C6B63]"
                        }`}
                      >
                        {item.complete ? (
                          <Check className="size-2.5 stroke-[2.5]" aria-hidden="true" />
                        ) : null}
                      </span>
                      <span
                        className={
                          item.complete ? "text-[#5C6B63]" : "font-medium text-[#172720]"
                        }
                      >
                        {item.label}
                      </span>
                      <span className="sr-only">
                        {item.complete ? ": lengkap" : ": belum lengkap"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>

      {/* 4. INDEPENDENT ANALYTICS CARDS — FULL-WIDTH TRAFFIC CHART & FUNNEL */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Independent Card 1: Daily Traffic Chart (8 cols) */}
        <div className="flex min-w-0 flex-col justify-between rounded-lg border border-[#E3E7E2] bg-white p-5 lg:col-span-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <h2 className="text-base font-semibold text-[#172720] sm:text-[17px]">
                  Tren Kunjungan
                </h2>
                {isPublished ? (
                  <span className="text-xs text-[#5C6B63]">{formattedDateSpan}</span>
                ) : null}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C6B63]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#123C30]" aria-hidden="true" />
                  <span>Kunjungan profil</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-0.5 w-3 border-t-2 border-dashed border-[#6D8579]"
                    aria-hidden="true"
                  />
                  <span>Pengunjung unik</span>
                </span>
              </div>
            </div>

            {isPublished ? (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div
                  role="group"
                  aria-label="Pilih rentang waktu"
                  className="inline-flex rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] p-0.5"
                >
                  {(["7d", "30d", "90d"] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={range === r}
                      onClick={() => setRange(r)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        range === r
                          ? "bg-white text-[#172720] shadow-2xs"
                          : "text-[#5C6B63] hover:text-[#172720]"
                      }`}
                    >
                      {r === "7d" ? "7 Hari" : r === "30d" ? "30 Hari" : "90 Hari"}
                    </button>
                  ))}
                </div>
                {onAnalytics ? (
                  <button
                    type="button"
                    onClick={onAnalytics}
                    className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#123C30] transition-colors hover:bg-[#EDF4EE]"
                  >
                    <span>Analitik lengkap</span>
                    <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Chart Body — Zero Excessive Top Whitespace, Full Container Width */}
          <div ref={chartContainerRef} className="relative mt-3 w-full">
            {!isPublished ? (
              <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-[#E3E7E2] bg-[#F7F8F5]/60 px-4 text-center">
                <p className="text-sm font-medium text-[#172720]">
                  Data performa belum tersedia
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#5C6B63]">
                  Terbitkan profil agar tayangan katalog, kunjungan profil, dan interaksi calon mitra mulai tercatat.
                </p>
              </div>
            ) : analyticsLoading && !activeAnalytics ? (
              <div className="flex h-52 items-center justify-center rounded-lg bg-[#F7F8F5]/60">
                <span className="text-xs text-[#5C6B63]">Memuat grafik kunjungan...</span>
              </div>
            ) : analyticsError && !activeAnalytics ? (
              <div className="flex h-52 flex-col items-center justify-center gap-2 rounded-lg border border-[#E3E7E2] bg-[#F7F8F5]/60 px-4 text-center">
                <p className="text-xs text-[#5C6B63]">{analyticsError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAnalyticsNonce((n) => n + 1)}
                  className="h-8 gap-1.5 rounded-lg border-[#E3E7E2] bg-white text-xs text-[#172720]"
                >
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  <span>Muat ulang</span>
                </Button>
              </div>
            ) : chartPts.length === 0 ? (
              <div className="flex h-52 items-center justify-center rounded-lg border border-dashed border-[#E3E7E2] bg-[#F7F8F5]/40 text-xs text-[#5C6B63]">
                Belum ada catatan kunjungan harian pada periode ini.
              </div>
            ) : (
              <>
                {/* Floating Tooltip Inside Chart Bounds */}
                {hoveredIdx !== null && chartPts[hoveredIdx] ? (
                  <div
                    className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#172720] px-3 py-1.5 text-xs text-white shadow-sm"
                    style={{
                      left: `${Math.min(82, Math.max(18, (chartPts[hoveredIdx].x / chartW) * 100))}%`,
                    }}
                  >
                    <p className="text-[11px] font-medium text-white/75">
                      {formatFullDateID(chartPts[hoveredIdx].date)}
                    </p>
                    <p className="mt-0.5 tabular-nums">
                      <span className="font-semibold text-[#AEDB70]">
                        {chartPts[hoveredIdx].views}
                      </span>{" "}
                      kunjungan · {chartPts[hoveredIdx].uniqueVisitors} unik
                    </p>
                  </div>
                ) : null}

                <svg
                  viewBox={`0 0 ${chartW} ${chartH}`}
                  width="100%"
                  height={chartH}
                  className="block w-full overflow-visible"
                  role="img"
                  aria-label={`Grafik tren kunjungan profil ${profile.name} periode ${formattedDateSpan}`}
                >
                  <defs>
                    <linearGradient id="saasViewsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#123C30" stopOpacity="0.1" />
                      <stop offset="100%" stopColor="#123C30" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal Grid Lines & Y-Axis Ticks */}
                  {[0, 0.5, 1].map((ratio, idx) => {
                    const y = chartH - padB - (chartH - padT - padB) * ratio;
                    const labelVal = Math.round(yAxisMax * ratio);
                    return (
                      <g key={idx}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={chartW - padR}
                          y2={y}
                          stroke={ratio === 0 ? "#D7DDD6" : "#EDF0EC"}
                          strokeWidth="1"
                        />
                        <text
                          x={padL - 8}
                          y={y + 3.5}
                          textAnchor="end"
                          className="fill-[#5C6B63] text-[11px] tabular-nums"
                        >
                          {labelVal}
                        </text>
                      </g>
                    );
                  })}

                  {/* Linear Area Fill */}
                  {viewsArea ? <path d={viewsArea} fill="url(#saasViewsFill)" /> : null}

                  {/* Unique Visitors Linear Dashed Line */}
                  {uniquePath ? (
                    <path
                      d={uniquePath}
                      fill="none"
                      stroke="#6D8579"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                      strokeLinejoin="round"
                    />
                  ) : null}

                  {/* Primary Profile Views Linear Line */}
                  {viewsPath ? (
                    <path
                      d={viewsPath}
                      fill="none"
                      stroke="#123C30"
                      strokeWidth="2"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  ) : null}

                  {/* Hover Crosshair & Active Point */}
                  {hoveredIdx !== null && chartPts[hoveredIdx] ? (
                    <g>
                      <line
                        x1={chartPts[hoveredIdx].x}
                        y1={padT}
                        x2={chartPts[hoveredIdx].x}
                        y2={chartH - padB}
                        stroke="#C8D0C7"
                        strokeDasharray="2 2"
                        strokeWidth="1"
                      />
                      <circle
                        cx={chartPts[hoveredIdx].x}
                        cy={chartPts[hoveredIdx].yUnique}
                        r="3"
                        fill="#6D8579"
                        stroke="#FFFFFF"
                        strokeWidth="1.5"
                      />
                      <circle
                        cx={chartPts[hoveredIdx].x}
                        cy={chartPts[hoveredIdx].yViews}
                        r="4"
                        fill="#123C30"
                        stroke="#AEDB70"
                        strokeWidth="2"
                      />
                    </g>
                  ) : null}

                  {/* X-Axis Formatted Date Ticks */}
                  {xTickIndices.map((idx) => {
                    const pt = chartPts[idx];
                    if (!pt) return null;
                    const anchor =
                      idx === 0
                        ? "start"
                        : idx === chartPts.length - 1
                          ? "end"
                          : "middle";
                    return (
                      <text
                        key={pt.date}
                        x={pt.x}
                        y={chartH - 6}
                        textAnchor={anchor}
                        className="fill-[#5C6B63] text-[11px]"
                      >
                        {formatAxisDateID(pt.date)}
                      </text>
                    );
                  })}

                  {/* Full-Height Hover Columns */}
                  {chartPts.map((pt, idx) => {
                    const colW = (chartW - padL - padR) / Math.max(chartPts.length, 1);
                    return (
                      <rect
                        key={`hit-${pt.date}`}
                        x={Math.max(padL, pt.x - colW / 2)}
                        y={padT}
                        width={Math.max(colW, 12)}
                        height={chartH - padT - padB}
                        fill="transparent"
                        className="cursor-crosshair"
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                      />
                    );
                  })}
                </svg>
              </>
            )}
          </div>
        </div>

        {/* Independent Card 2: Conversion Funnel & Compact Traffic Sources (4 cols) */}
        <div className="flex min-w-0 flex-col justify-between rounded-lg border border-[#E3E7E2] bg-white p-5 lg:col-span-4">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-[#172720] sm:text-[17px]">
                Funnel Konversi
              </h2>
              {isPublished ? (
                <span className="text-xs text-[#5C6B63]">Antar tahap</span>
              ) : null}
            </div>

            {!isPublished ? (
              <p className="mt-3 text-[13px] leading-5 text-[#5C6B63]">
                Tahapan konversi audiens akan tampil setelah profil dipublikasikan.
              </p>
            ) : analyticsLoading && funnel.length === 0 ? (
              <div className="mt-4 space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-8 animate-pulse rounded bg-[#F1F4F0]" />
                ))}
              </div>
            ) : funnel.length > 0 ? (
              <div className="mt-4 space-y-3.5">
                {funnel.map((step, idx) => {
                  const displayRate =
                    idx === 0 ? (step.count > 0 ? "100%" : "0%") : `${step.conversion}%`;
                  const barPct =
                    funnelMaxCount > 0
                      ? Math.min(100, Math.max(step.count > 0 ? 4 : 0, (step.count / funnelMaxCount) * 100))
                      : 0;
                  return (
                    <div key={step.stage} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[13px]">
                        <span className="truncate text-[#172720]">{step.stage}</span>
                        <div className="flex items-center gap-2 shrink-0 tabular-nums">
                          <span className="font-semibold text-[#172720]">
                            {step.count.toLocaleString("id-ID")}
                          </span>
                          <span
                            className="w-11 text-right text-xs text-[#5C6B63]"
                            title={
                              idx === 0
                                ? "Basis tayangan katalog"
                                : "Persentase konversi dari tahap sebelumnya"
                            }
                          >
                            {displayRate}
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EDF4EE]">
                        <div
                          className="h-full rounded-full bg-[#123C30] transition-all duration-300"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-[13px] text-[#5C6B63]">
                Belum ada data funnel pada periode ini.
              </p>
            )}
          </div>

          {/* Compact Traffic Sources Section */}
          <div className="mt-5 border-t border-[#E3E7E2] pt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13px] font-semibold text-[#172720]">Sumber Trafik</h3>
              {isPublished && onAnalytics ? (
                <button
                  type="button"
                  onClick={onAnalytics}
                  className="text-xs font-medium text-[#123C30] hover:underline"
                >
                  Lihat detail
                </button>
              ) : null}
            </div>

            {!isPublished ? (
              <p className="mt-2 text-xs text-[#5C6B63]">Belum tersedia untuk draft.</p>
            ) : trafficSources.length > 0 ? (
              <ul className="mt-2.5 space-y-2">
                {trafficSources.slice(0, 4).map((src) => (
                  <li
                    key={src.source}
                    className="flex items-center justify-between gap-2 text-[13px]"
                  >
                    <span className="truncate text-[#5C6B63]">{src.label}</span>
                    <span className="shrink-0 font-medium tabular-nums text-[#172720]">
                      {src.percentage}%
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-[#5C6B63]">
                Sumber trafik belum tercatat pada periode ini.
              </p>
            )}
          </div>
        </div>
      </div>
    </motion.section>
  );
}
