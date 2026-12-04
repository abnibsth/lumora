"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Compass,
  Store,
  ExternalLink,
  Info,
  Loader2,
  Sparkles,
  ArrowRight,
  Target,
  Share2,
  Search,
  CheckCircle2,
  Lightbulb,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { fetchBusinessAnalytics } from "@/lib/api";
import {
  buildLinearPath,
  formatAxisDateID,
  formatDateRangeID,
  formatFullDateID,
} from "@/lib/analytics-format";
import { ROUTES } from "@/lib/constants";
import type { BusinessAnalytics } from "@/types/analytics";
import type { OwnedBusiness } from "@/types/business";

export function BusinessAnalyticsView({
  business,
  businesses = [],
  onSelectBusiness,
  onNavigateToProfiles,
}: {
  business: OwnedBusiness | null;
  businesses?: OwnedBusiness[];
  onSelectBusiness: (id: string) => void;
  onNavigateToProfiles: () => void;
}) {
  const [range, setRange] = useState<"7d" | "30d" | "90d">("30d");
  const [loading, setLoading] = useState(false);
  const [analytics, setAnalytics] = useState<BusinessAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!business?.id) return;
    let active = true;
    setLoading(true);
    setError(null);
    setAnalytics(null);
    setHoveredIdx(null);

    fetchBusinessAnalytics(business.id, range).then((res) => {
      if (!active) return;
      setLoading(false);
      if (res.ok && res.data) {
        setAnalytics(res.data);
      } else {
        setError(res.error || "Gagal memuat analitik bisnis.");
      }
    });

    return () => {
      active = false;
    };
  }, [business?.id, range]);

  const summary = analytics?.summary;
  const timeSeries = useMemo(() => analytics?.timeSeries || [], [analytics]);
  const funnel = useMemo(() => analytics?.funnel || [], [analytics]);
  const sources = useMemo(() => analytics?.trafficSource || [], [analytics]);

  // Derived real insights from live analytics payload
  const sortedSources = useMemo(
    () => [...sources].sort((a, b) => b.count - a.count),
    [sources],
  );
  const topSource = sortedSources[0] ?? null;
  const bestFunnelTransition = useMemo(() => {
    if (funnel.length < 2) return null;
    const transitions = funnel.slice(1).map((step, i) => ({
      from: funnel[i].stage,
      to: step.stage,
      conversion: step.conversion,
      count: step.count,
    }));
    const withData = transitions.filter((t) => t.count > 0);
    if (withData.length === 0) return null;
    return withData.reduce((best, cur) =>
      cur.conversion > best.conversion ? cur : best,
    );
  }, [funnel]);
  const bookmarkToCollabStep = funnel[3] ?? null;
  const hasActivity = Boolean(
    summary &&
      (summary.catalogImpressions > 0 ||
        summary.profileViews > 0 ||
        summary.bookmarksCount > 0 ||
        summary.collabRequests > 0),
  );

  // Responsive full-width chart geometry
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState(820);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const updateWidth = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      if (next >= 280) setMeasuredWidth(next);
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [business?.id]);

  const chartHeight = 220;
  const chartWidth = Math.max(measuredWidth, 320);
  const padL = 36;
  const padR = 12;
  const padT = 10;
  const padB = 28;

  const maxViews = useMemo(() => {
    const highest = Math.max(...timeSeries.map((p) => p.views), 4);
    const step = highest <= 10 ? 2 : highest <= 50 ? 10 : Math.ceil(highest / 4 / 10) * 10;
    return Math.ceil((highest * 1.15) / step) * step;
  }, [timeSeries]);

  const viewPts = useMemo(() => {
    if (timeSeries.length === 0) return [];
    const usableW = chartWidth - padL - padR;
    const usableH = chartHeight - padT - padB;
    const baseY = chartHeight - padB;

    return timeSeries.map((p, idx) => {
      const x =
        timeSeries.length === 1
          ? padL + usableW / 2
          : padL + (idx / (timeSeries.length - 1)) * usableW;
      const y = baseY - (Math.max(0, p.views) / maxViews) * usableH;
      return { x, y, ...p };
    });
  }, [timeSeries, maxViews, chartWidth]);

  const viewsCurve = useMemo(() => buildLinearPath(viewPts), [viewPts]);

  const viewsArea = useMemo(() => {
    if (viewPts.length < 2) return "";
    const last = viewPts[viewPts.length - 1];
    const first = viewPts[0];
    const baseY = chartHeight - padB;
    return `${viewsCurve} L ${last.x.toFixed(1)} ${baseY.toFixed(1)} L ${first.x.toFixed(1)} ${baseY.toFixed(1)} Z`;
  }, [viewPts, viewsCurve]);

  const xTickIndices = useMemo(() => {
    const len = viewPts.length;
    if (len === 0) return [];
    const maxTicks = chartWidth < 460 ? 3 : chartWidth < 720 ? 5 : 6;
    if (len <= maxTicks) return viewPts.map((_, i) => i);
    const step = (len - 1) / (maxTicks - 1);
    const set = new Set<number>();
    for (let i = 0; i < maxTicks; i++) set.add(Math.round(i * step));
    return Array.from(set).sort((a, b) => a - b);
  }, [viewPts, chartWidth]);

  const funnelMaxCount = useMemo(() => {
    return Math.max(...funnel.map((s) => s.count), 0);
  }, [funnel]);

  if (!business) {
    return (
      <Card className="flex flex-col items-center justify-center rounded-lg border border-[#E3E7E2] bg-white p-8 text-center shadow-none sm:p-14">
        <div className="flex size-10 items-center justify-center rounded-lg bg-[#EDF4EE] text-[#123C30]">
          <Store className="size-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-[#172720]">Belum Ada Profil Bisnis</h2>
        <p className="mt-1 max-w-sm text-sm text-[#5C6B63]">
          Buat profil bisnis UMKM Anda terlebih dahulu untuk mulai memanfaatkan analitik kunjungan dan peluang kemitraan.
        </p>
        <Button onClick={onNavigateToProfiles} className="mt-4 h-9 rounded-lg bg-[#123C30] px-4 text-xs font-medium text-white hover:bg-[#0D2E25]">
          Buat Profil Bisnis
        </Button>
      </Card>
    );
  }

  const isPublished = business.status === "published";
  const rangeLabel =
    range === "7d" ? "7 hari terakhir" : range === "90d" ? "90 hari terakhir" : "30 hari terakhir";
  const dateSpan =
    formatDateRangeID(analytics?.startDate, analytics?.endDate) ??
    (timeSeries.length >= 2
      ? formatDateRangeID(timeSeries[0].date, timeSeries[timeSeries.length - 1].date)
      : null) ??
    rangeLabel;

  return (
    <div className="space-y-4 pb-10">
      {/* 1. COMPACT SAAS HEADER */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#172720] sm:text-[26px]">
            Analitik Profil
          </h1>
          <p className="mt-0.5 text-[13px] text-[#5C6B63]">
            Performa jangkauan dan minat kemitraan untuk{" "}
            <strong className="font-semibold text-[#172720]">{business.name}</strong> · {dateSpan}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {businesses.length > 1 && (
            <select
              aria-label="Pilih bisnis untuk analitik"
              value={business.id}
              onChange={(e) => onSelectBusiness(e.target.value)}
              className="h-9 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] focus:border-[#123C30] focus:outline-none cursor-pointer"
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.status === "published" ? "Terbit" : "Draft"})
                </option>
              ))}
            </select>
          )}

          {/* Segmented Time Range Selector */}
          <div
            role="group"
            aria-label="Rentang waktu analitik"
            className="inline-flex rounded-md border border-[#E3E7E2] bg-[#F7F8F5] p-0.5"
          >
            {(["7d", "30d", "90d"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  range === r
                    ? "bg-white text-[#172720] shadow-2xs"
                    : "text-[#5C6B63] hover:text-[#172720]"
                }`}
              >
                {r === "7d" ? "7 Hari" : r === "30d" ? "30 Hari" : "90 Hari"}
              </button>
            ))}
          </div>

          {isPublished && (
            <Link
              href={ROUTES.business(business.slug)}
              target="_blank"
              className="inline-flex h-9 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE] transition-colors"
            >
              <span>Profil Publik</span>
              <ExternalLink className="size-3 text-[#5C6B63]" />
            </Link>
          )}
        </div>
      </section>

      {/* 2. DRAFT NOTICE */}
      {!isPublished && (
        <div className="flex flex-col gap-3 rounded-lg border border-[#E3E7E2] bg-white px-4 py-3 text-xs text-[#5C6B63] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Info className="size-4 shrink-0 text-[#123C30]" />
            <span>
              Profil masih berstatus <strong className="text-[#172720]">Draft</strong>. Terbitkan profil agar kunjungan publik mulai tercatat.
            </span>
          </div>
          <Button
            size="sm"
            onClick={onNavigateToProfiles}
            className="h-8 shrink-0 rounded-md bg-[#123C30] px-3 text-xs font-medium text-white hover:bg-[#0D2E25]"
          >
            Terbitkan Profil
          </Button>
        </div>
      )}

      {/* Loading & Error States */}
      {loading && !analytics && (
        <div className="flex flex-col items-center justify-center py-16 text-[#5C6B63]">
          <Loader2 className="size-5 animate-spin text-[#123C30]" />
          <p className="mt-2 text-xs font-medium">Memuat data analitik...</p>
        </div>
      )}

      {error && !analytics && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-center text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      {/* 3. FOUR CONSISTENT KPI CARDS */}
      {summary && (
        <section aria-label="Metrik Utama" className="space-y-3">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: "Tayangan Katalog",
                value: summary.catalogImpressions,
                change: summary.impressionsChange,
                sub: "vs periode lalu",
              },
              {
                label: "Kunjungan Profil",
                value: summary.profileViews,
                change: summary.viewsChange,
                sub: `${summary.uniqueVisitors.toLocaleString("id-ID")} pengunjung unik`,
              },
              {
                label: "Disimpan Calon Mitra",
                value: summary.bookmarksCount,
                change: summary.bookmarksChange,
                sub: `${summary.contactClicks.toLocaleString("id-ID")} klik kontak`,
              },
              {
                label: "Permintaan Kolaborasi",
                value: summary.collabRequests,
                change: summary.collabChange,
                sub: "Proposal kemitraan masuk",
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-lg border border-[#E3E7E2] bg-white px-5 py-4"
              >
                <p className="text-[13px] font-medium text-[#5C6B63]">{kpi.label}</p>
                <div className="mt-2.5 flex items-baseline justify-between gap-2">
                  <p className="text-[28px] font-semibold leading-none tabular-nums tracking-tight text-[#172720] sm:text-[30px]">
                    {kpi.value.toLocaleString("id-ID")}
                  </p>
                  <span
                    className={`text-xs font-medium tabular-nums ${
                      kpi.change > 0
                        ? "text-emerald-700"
                        : kpi.change < 0
                          ? "text-rose-700"
                          : "text-[#5C6B63]"
                    }`}
                  >
                    {kpi.change > 0 ? `+${kpi.change}%` : `${kpi.change}%`}
                  </span>
                </div>
                <p className="mt-2 truncate text-xs text-[#5C6B63]">{kpi.sub}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. INDEPENDENT DAILY VIEWS CHART CARD */}
      <section aria-label="Grafik Tren Kunjungan">
        <div className="rounded-lg border border-[#E3E7E2] bg-white p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-[#172720] sm:text-[17px]">
                Tren Kunjungan Harian
              </h2>
              <p className="mt-0.5 text-xs text-[#5C6B63]">
                Volume kunjungan profil harian ({dateSpan})
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs text-[#5C6B63]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#172720]">
                <span className="size-2 rounded-full bg-[#123C30]" />
                Kunjungan Profil
              </span>
              {summary ? (
                <span className="tabular-nums">
                  Pengunjung unik: <strong className="text-[#172720]">{summary.uniqueVisitors}</strong>
                </span>
              ) : null}
            </div>
          </div>

          <div ref={chartContainerRef} className="relative mt-3 w-full">
            {hoveredIdx !== null && viewPts[hoveredIdx] && (
              <div
                className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#172720] px-3 py-1.5 text-xs text-white shadow-sm"
                style={{
                  left: `${Math.min(82, Math.max(18, (viewPts[hoveredIdx].x / chartWidth) * 100))}%`,
                }}
              >
                <p className="text-[11px] font-medium text-white/75">
                  {formatFullDateID(viewPts[hoveredIdx].date)}
                </p>
                <p className="mt-0.5 tabular-nums">
                  <span className="font-semibold text-[#AEDB70]">
                    {viewPts[hoveredIdx].views}
                  </span>{" "}
                  kunjungan · {viewPts[hoveredIdx].uniqueVisitors} unik
                </p>
              </div>
            )}

            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              width="100%"
              height={chartHeight}
              className="block w-full overflow-visible"
              role="img"
              aria-label={`Grafik tren kunjungan harian ${business.name} periode ${dateSpan}`}
            >
              <defs>
                <linearGradient id="viewsSoftGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#123C30" stopOpacity="0.1" />
                  <stop offset="100%" stopColor="#123C30" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0, 0.5, 1].map((ratio, idx) => {
                const y = chartHeight - padB - (chartHeight - padT - padB) * ratio;
                const val = Math.round(maxViews * ratio);
                return (
                  <g key={idx}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartWidth - padR}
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
                      {val}
                    </text>
                  </g>
                );
              })}

              {viewsArea && <path d={viewsArea} fill="url(#viewsSoftGrad)" />}

              {viewsCurve && (
                <path
                  d={viewsCurve}
                  fill="none"
                  stroke="#123C30"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {hoveredIdx !== null && viewPts[hoveredIdx] ? (
                <g>
                  <line
                    x1={viewPts[hoveredIdx].x}
                    y1={padT}
                    x2={viewPts[hoveredIdx].x}
                    y2={chartHeight - padB}
                    stroke="#C8D0C7"
                    strokeDasharray="2 2"
                    strokeWidth="1"
                  />
                  <circle
                    cx={viewPts[hoveredIdx].x}
                    cy={viewPts[hoveredIdx].y}
                    r={4.25}
                    fill="#123C30"
                    stroke="#AEDB70"
                    strokeWidth="2"
                  />
                </g>
              ) : null}

              {xTickIndices.map((idx) => {
                const pt = viewPts[idx];
                if (!pt) return null;
                const anchor =
                  idx === 0
                    ? "start"
                    : idx === viewPts.length - 1
                      ? "end"
                      : "middle";
                return (
                  <text
                    key={pt.date}
                    x={pt.x}
                    y={chartHeight - 6}
                    textAnchor={anchor}
                    className="fill-[#5C6B63] text-[11px]"
                  >
                    {formatAxisDateID(pt.date)}
                  </text>
                );
              })}

              {viewPts.map((pt, i) => {
                const colW = (chartWidth - padL - padR) / Math.max(viewPts.length, 1);
                return (
                  <rect
                    key={`hit-${pt.date}`}
                    x={Math.max(padL, pt.x - colW / 2)}
                    y={padT}
                    width={Math.max(colW, 12)}
                    height={chartHeight - padT - padB}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                );
              })}
            </svg>
          </div>
        </div>
      </section>

      {/* 5. SIDE-BY-SIDE: REFINED STEP FUNNEL & ACQUISITION CHANNELS */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* REFINED STEP FUNNEL */}
        <div className="flex flex-col justify-between rounded-lg border border-[#E3E7E2] bg-white p-5">
          <div>
            <div className="flex items-center justify-between border-b border-[#E3E7E2] pb-3">
              <div>
                <h3 className="flex items-center gap-1.5 text-base font-semibold text-[#172720]">
                  <Target className="size-4 text-[#123C30]" aria-hidden="true" />
                  <span>Funnel Konversi Kemitraan</span>
                </h3>
                <p className="mt-0.5 text-xs text-[#5C6B63]">
                  Konversi antar tahap dari tayangan katalog hingga permintaan kolaborasi.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {funnel.map((step, idx) => {
                const displayRate =
                  idx === 0 ? (step.count > 0 ? "100%" : "0%") : `${step.conversion}%`;
                const barPct =
                  funnelMaxCount > 0
                    ? Math.min(100, Math.max(step.count > 0 ? 4 : 0, (step.count / funnelMaxCount) * 100))
                    : 0;
                return (
                  <div key={step.stage} className="space-y-1">
                    <div className="flex items-center justify-between text-[13px]">
                      <div className="flex items-center gap-2">
                        <span className="text-xs tabular-nums text-[#5C6B63]">
                          0{idx + 1}
                        </span>
                        <span className="font-medium text-[#172720]">{step.stage}</span>
                      </div>

                      <div className="flex items-center gap-2 tabular-nums">
                        <span className="text-sm font-semibold text-[#172720]">
                          {step.count.toLocaleString("id-ID")}
                        </span>
                        <span
                          className="w-11 text-right text-xs font-medium text-[#5C6B63]"
                          title={idx === 0 ? "Basis tayangan katalog" : "Konversi dari tahap sebelumnya"}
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
          </div>

          <div className="mt-5 flex items-center gap-1.5 border-t border-[#E3E7E2] pt-3 text-[11px] text-[#5C6B63]">
            <CheckCircle2 className="size-3.5 shrink-0 text-[#123C30]" aria-hidden="true" />
            {bestFunnelTransition ? (
              <span>
                Konversi tertinggi pada tahap{" "}
                <strong className="text-[#172720]">
                  {bestFunnelTransition.from} → {bestFunnelTransition.to} ({bestFunnelTransition.conversion}%)
                </strong>
                .
              </span>
            ) : (
              <span>Belum ada data konversi pada rentang {range === "7d" ? "7 hari" : range === "90d" ? "90 hari" : "30 hari"} terakhir.</span>
            )}
          </div>
        </div>

        {/* ACQUISITION CHANNELS */}
        <div className="flex flex-col justify-between rounded-lg border border-[#E3E7E2] bg-white p-5">
          <div>
            <div className="flex items-center justify-between border-b border-[#E3E7E2] pb-3">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#172720]">
                  <Share2 className="size-4 text-[#123C30]" aria-hidden="true" />
                  <span>Kanal Penemuan Usaha</span>
                </h3>
                <p className="mt-0.5 text-xs text-[#5C6B63]">
                  Distribusi sumber kunjungan yang mengarahkan mitra ke profil Anda.
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              {sortedSources.map((src, idx) => {
                const IconComponent =
                  src.source === "explore" ? Compass :
                  src.source === "search" ? Search :
                  src.source === "matching" ? Sparkles : Share2;

                return (
                  <div key={src.source} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <IconComponent className="size-3.5 text-[#5C6B63]" aria-hidden="true" />
                        <span className="font-medium text-[#172720]">{src.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5 tabular-nums">
                        <span className="font-semibold text-[#172720]">{src.count}</span>
                        <span className="text-[11px] text-[#5C6B63]">({src.percentage}%)</span>
                      </div>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EDF4EE]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          idx === 0 ? "bg-[#123C30]" : idx === 1 ? "bg-[#2C624D]" : "bg-[#AEDB70]"
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(src.count > 0 ? 4 : 0, src.percentage))}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#E3E7E2] pt-3 text-[11px]">
            {topSource && topSource.count > 0 ? (
              <>
                <span className="rounded bg-[#EDF4EE] px-2 py-0.5 font-medium text-[#123C30]">
                  Utama: {topSource.label} ({topSource.percentage}%)
                </span>
                {sortedSources.slice(1, 3).map((src) => (
                  <span
                    key={src.source}
                    className="rounded border border-[#E3E7E2] bg-[#F7F8F5] px-2 py-0.5 text-[#5C6B63]"
                  >
                    {src.label.split(" ")[0]}: {src.percentage}%
                  </span>
                ))}
              </>
            ) : (
              <span className="text-[#5C6B63]">Belum ada distribusi sumber kunjungan pada periode ini.</span>
            )}
          </div>
        </div>
      </div>

      {/* 6. EDITORIAL INSIGHT SECTION */}
      <section aria-label="Catatan Kinerja & Rekomendasi">
        <div className="rounded-lg border border-[#E3E7E2] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E3E7E2] pb-3">
            <div className="flex items-center gap-2">
              <Lightbulb className="size-4 text-[#123C30]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#172720]">
                Catatan Kinerja &amp; Rekomendasi
              </h3>
            </div>
            <span className="text-[11px] text-[#5C6B63]">Berbasis data aktivitas periode ini</span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-5 text-xs leading-relaxed text-[#5C6B63] md:grid-cols-3">
            <div className="space-y-1">
              <strong className="block text-xs font-semibold text-[#172720]">1. Kanal Penemuan Utama</strong>
              <p>
                {topSource && topSource.count > 0
                  ? `${topSource.label} menyumbang ${topSource.percentage}% kunjungan profil ${business.name}. Menjaga akurasi lokasi (${business.location}) dan kategori ${business.category} menjaga visibilitas tetap tinggi.`
                  : `Belum ada kunjungan tercatat untuk ${business.name} pada periode ini. Pastikan profil sudah berstatus Terbit dan bagikan tautannya kepada calon mitra.`}
              </p>
            </div>

            <div className="space-y-1">
              <strong className="block text-xs font-semibold text-[#172720]">2. Efektivitas Konversi Kemitraan</strong>
              <p>
                {summary && summary.collabRequests > 0
                  ? `Tercatat ${summary.collabRequests} permintaan kolaborasi dari ${summary.bookmarksCount} mitra yang menyimpan profil (${bookmarkToCollabStep?.conversion ?? 0}%). Narasi profil dan Business Model Canvas membantu mempercepat keputusan mitra.`
                  : hasActivity
                  ? `Profil telah dilihat ${summary?.profileViews ?? 0} kali dan disimpan ${summary?.bookmarksCount ?? 0} kali. Perjelas target kebutuhan kemitraan agar lebih banyak mitra mengirim proposal.`
                  : `Lengkapi 9 blok Business Model Canvas dan kebutuhan kemitraan agar calon mitra langsung memahami peluang kerja sama saat membuka profil.`}
              </p>
            </div>

            <div className="space-y-1">
              <strong className="block text-xs font-semibold text-[#172720]">3. Pertumbuhan &amp; Kelengkapan Data</strong>
              <p>
                {summary && summary.viewsChange > 0
                  ? `Kunjungan profil meningkat +${summary.viewsChange}% dibanding periode sebelumnya. Terus perbarui milestone perjalanan usaha agar skor kecocokan Smart Matching tetap optimal.`
                  : `Memperbarui milestone perkembangan usaha dan cerita terbaru membantu profil ${business.name} lebih mudah muncul di rekomendasi Smart Matching mitra.`}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#E3E7E2] pt-3 text-xs">
            <span className="text-[11px] text-[#5C6B63]">Ingin memperbarui cerita atau target kemitraan?</span>
            <button
              type="button"
              onClick={onNavigateToProfiles}
              className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#123C30] hover:underline"
            >
              <span>Perbarui Profil Bisnis</span>
              <ArrowRight className="size-3" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
