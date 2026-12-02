"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Layers,
} from "lucide-react";
import type { AdminOverview } from "@/lib/api";

export type AdminRecentBusiness = AdminOverview["recentBusinesses"][number];

const ID_MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const ID_MONTHS_FULL = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export function formatAdminNumber(val: number): string {
  return new Intl.NumberFormat("id-ID").format(val);
}

export function formatAdminDate(dateStr: string): string {
  const match = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = Number(match[1]);
    const monthIdx = Number(match[2]) - 1;
    const day = Number(match[3]);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      return `${day} ${ID_MONTHS_SHORT[monthIdx]} ${year}`;
    }
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "-";
  return `${d.getUTCDate()} ${ID_MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatPublicationStatus(
  status: AdminRecentBusiness["status"],
): { label: string; dotClass: string; textClass: string } {
  switch (status) {
    case "published":
      return {
        label: "Terbit",
        dotClass: "bg-[#123C30]",
        textClass: "text-[#172720]",
      };
    case "draft":
      return {
        label: "Draft",
        dotClass: "bg-[#94A3B8]",
        textClass: "text-[#5C6B63]",
      };
    case "archived":
      return {
        label: "Diarsipkan",
        dotClass: "bg-[#CBD5E1]",
        textClass: "text-[#5C6B63]",
      };
    default:
      return {
        label: status,
        dotClass: "bg-[#94A3B8]",
        textClass: "text-[#5C6B63]",
      };
  }
}

export interface MonthlyChartPoint {
  key: string;
  shortLabel: string;
  fullLabel: string;
  count: number;
  isCurrentMonth: boolean;
}

export function buildSixMonthWindow(
  rawGrowth: Array<{ month: string; count: number }>,
  referenceDate: Date = new Date(),
): MonthlyChartPoint[] {
  const lookup = new Map<string, number>();

  for (const item of rawGrowth) {
    const isoMatch = item.month.match(/^(\d{4})-(\d{2})/);
    if (isoMatch) {
      const key = `${isoMatch[1]}-${isoMatch[2]}`;
      lookup.set(key, (lookup.get(key) ?? 0) + item.count);
      continue;
    }
    const parsed = new Date(item.month);
    if (!Number.isNaN(parsed.getTime())) {
      const key = `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, "0")}`;
      lookup.set(key, (lookup.get(key) ?? 0) + item.count);
    }
  }

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth();
  const points: MonthlyChartPoint[] = [];

  for (let i = 5; i >= 0; i--) {
    const target = new Date(refYear, refMonth - i, 1);
    const y = target.getFullYear();
    const m = target.getMonth();
    const key = `${y}-${String(m + 1).padStart(2, "0")}`;
    const shortYear = String(y).slice(-2);

    points.push({
      key,
      shortLabel: `${ID_MONTHS_SHORT[m]} ${shortYear}`,
      fullLabel: `${ID_MONTHS_FULL[m]} ${y}`,
      count: lookup.get(key) ?? 0,
      isCurrentMonth: i === 0,
    });
  }

  return points;
}

function buildYAxisTicks(maxValue: number): number[] {
  if (maxValue <= 0) return [0];
  if (maxValue <= 2) return [0, maxValue];
  const step = Math.ceil(maxValue / 2);
  const top = step * 2;
  return [0, step, top];
}

export function AdminRegistrationChart({
  registrationGrowth,
  referenceDate,
}: {
  registrationGrowth: Array<{ month: string; count: number }> | undefined;
  referenceDate?: Date;
}) {
  const chartId = useId();
  const hasDataSource = Array.isArray(registrationGrowth);

  const months = useMemo(
    () => buildSixMonthWindow(registrationGrowth ?? [], referenceDate),
    [registrationGrowth, referenceDate],
  );

  const totalCount = useMemo(
    () => months.reduce((sum, point) => sum + point.count, 0),
    [months],
  );
  const maxCount = useMemo(
    () => Math.max(...months.map((point) => point.count), 0),
    [months],
  );
  const yTicks = useMemo(() => buildYAxisTicks(maxCount), [maxCount]);
  const yAxisMax = yTicks[yTicks.length - 1] || 1;

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const activePoint = hoveredKey
    ? months.find((m) => m.key === hoveredKey) ?? null
    : null;

  const periodSpan =
    months.length >= 2
      ? `${months[0].shortLabel} – ${months[months.length - 1].shortLabel}`
      : "6 bulan terakhir";

  // SVG dimensions
  const chartWidth = 460;
  const chartHeight = 200;
  const paddingLeft = 34;
  const paddingRight = 12;
  const paddingTop = 20;
  const paddingBottom = 34;
  const usableWidth = chartWidth - paddingLeft - paddingRight;
  const usableHeight = chartHeight - paddingTop - paddingBottom;
  const colWidth = usableWidth / months.length;
  const barWidth = Math.min(30, colWidth * 0.48);

  return (
    <section
      aria-label="Pendaftaran Profil Bulanan"
      className="flex flex-col rounded-lg border border-[#E3E7E2] bg-white p-5 xl:col-span-5"
    >
      {/* Clean Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-[#172720]">
            Pendaftaran Profil Bulanan
          </h2>
          <p className="mt-0.5 text-xs text-[#5C6B63]">
            6 bulan terakhir · {periodSpan}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-xl font-semibold leading-none tracking-tight tabular-nums text-[#172720]">
            {hasDataSource ? formatAdminNumber(totalCount) : "—"}
          </div>
          <p className="mt-1 text-[11px] text-[#5C6B63]">Total periode</p>
        </div>
      </div>

      {/* Tooltip / Inspection Line */}
      <div
        aria-live="polite"
        className="mt-3 flex min-h-7 items-center justify-between gap-2 rounded-md border border-[#E3E7E2] bg-[#F7F8F5] px-3 py-1.5 text-xs"
      >
        {activePoint ? (
          <>
            <span className="font-medium text-[#172720]">
              {activePoint.fullLabel}
              {activePoint.isCurrentMonth ? (
                <span className="ml-1.5 font-normal text-[#5C6B63]">
                  (Bulan berjalan)
                </span>
              ) : null}
            </span>
            <span className="font-semibold tabular-nums text-[#123C30]">
              {formatAdminNumber(activePoint.count)} profil baru
            </span>
          </>
        ) : (
          <span className="text-[#5C6B63]">
            Arahkan atau pilih batang bulan untuk melihat rincian pendaftaran.
          </span>
        )}
      </div>

      {/* Bar Chart Area */}
      <div className="mt-4 flex-1">
        {!hasDataSource ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#E3E7E2] bg-[#F7F8F5] px-4 py-10 text-center">
            <Calendar className="size-5 text-[#5C6B63]" aria-hidden="true" />
            <p className="mt-2 text-xs font-medium text-[#172720]">
              Data grafik belum tersedia
            </p>
            <p className="mt-0.5 text-[11px] text-[#5C6B63]">
              Muat ulang halaman untuk mencoba mengambil data pendaftaran bulanan.
            </p>
          </div>
        ) : maxCount === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#E3E7E2] bg-[#F7F8F5] px-4 py-10 text-center">
            <Calendar className="size-5 text-[#5C6B63]" aria-hidden="true" />
            <p className="mt-2 text-xs font-medium text-[#172720]">
              0 pendaftaran dalam 6 bulan terakhir
            </p>
            <p className="mt-0.5 text-[11px] text-[#5C6B63]">
              Belum ada profil bisnis baru yang tercatat pada periode {periodSpan}.
            </p>
          </div>
        ) : (
          <div className="w-full" onMouseLeave={() => setHoveredKey(null)}>
            <svg
              role="img"
              aria-labelledby={chartId}
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="h-auto w-full select-none overflow-visible"
            >
              <title id={chartId}>
                Grafik pendaftaran profil bisnis baru selama 6 bulan terakhir ({periodSpan})
              </title>

              {/* Horizontal Grid Lines & Integer Y-Axis Labels */}
              {yTicks.map((tick) => {
                const ratio = tick / yAxisMax;
                const y = paddingTop + usableHeight - ratio * usableHeight;
                const isBaseline = tick === 0;
                return (
                  <g key={tick}>
                    <line
                      x1={paddingLeft}
                      y1={y}
                      x2={chartWidth - paddingRight}
                      y2={y}
                      stroke={isBaseline ? "#CFD6CE" : "#E3E7E2"}
                      strokeDasharray={isBaseline ? undefined : "3 3"}
                      strokeWidth={isBaseline ? "1" : "1"}
                    />
                    <text
                      x={paddingLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fontSize="10"
                      fill="#5C6B63"
                      className="tabular-nums"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Bars */}
              {months.map((item, idx) => {
                const colCenter = paddingLeft + idx * colWidth + colWidth / 2;
                const barX = colCenter - barWidth / 2;
                const barH =
                  item.count > 0
                    ? Math.max(3, (item.count / yAxisMax) * usableHeight)
                    : 0;
                const barY = paddingTop + usableHeight - barH;
                const isActive = hoveredKey === item.key;

                return (
                  <g
                    key={item.key}
                    tabIndex={0}
                    role="button"
                    aria-label={`${item.fullLabel}${item.isCurrentMonth ? " (Bulan berjalan)" : ""}: ${item.count} profil baru`}
                    onMouseEnter={() => setHoveredKey(item.key)}
                    onFocus={() => setHoveredKey(item.key)}
                    onBlur={() =>
                      setHoveredKey((prev) => (prev === item.key ? null : prev))
                    }
                    onClick={() =>
                      setHoveredKey((prev) => (prev === item.key ? null : item.key))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setHoveredKey((prev) =>
                          prev === item.key ? null : item.key,
                        );
                      }
                    }}
                    className="cursor-pointer outline-none"
                  >
                    {/* Invisible full-column hit target + subtle hover highlight */}
                    <rect
                      x={paddingLeft + idx * colWidth + 2}
                      y={paddingTop - 6}
                      width={colWidth - 4}
                      height={usableHeight + 10}
                      rx="4"
                      fill={isActive ? "#EDF4EE" : "transparent"}
                    />

                    {/* Actual Bar (zero count intentionally renders no bar, only "0" label) */}
                    {item.count > 0 ? (
                      <rect
                        x={barX}
                        y={barY}
                        width={barWidth}
                        height={barH}
                        rx="4"
                        fill={
                          item.isCurrentMonth
                            ? isActive
                              ? "#123C30"
                              : "#2F6654"
                            : isActive
                              ? "#0D2E25"
                              : "#123C30"
                        }
                      />
                    ) : null}

                    {/* Value Label */}
                    <text
                      x={colCenter}
                      y={
                        item.count > 0
                          ? barY - 6
                          : paddingTop + usableHeight - 6
                      }
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight={item.count > 0 ? "600" : "400"}
                      fill={item.count > 0 ? "#172720" : "#94A3B8"}
                      className="tabular-nums"
                    >
                      {item.count}
                    </text>

                    {/* Month Label */}
                    <text
                      x={colCenter}
                      y={paddingTop + usableHeight + 18}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight={isActive ? "600" : "500"}
                      fill={isActive ? "#123C30" : "#5C6B63"}
                    >
                      {item.shortLabel}
                    </text>

                    {/* Subtle dot under current incomplete month */}
                    {item.isCurrentMonth ? (
                      <circle
                        cx={colCenter}
                        cy={paddingTop + usableHeight + 27}
                        r="2"
                        fill="#AEDB70"
                        stroke="#123C30"
                        strokeWidth="0.75"
                      />
                    ) : null}
                  </g>
                );
              })}
            </svg>

            {/* Screen-reader data table */}
            <div className="sr-only">
              <table>
                <caption>Pendaftaran profil bisnis 6 bulan terakhir</caption>
                <thead>
                  <tr>
                    <th>Bulan</th>
                    <th>Status Periode</th>
                    <th>Jumlah Profil</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((m) => (
                    <tr key={m.key}>
                      <td>{m.fullLabel}</td>
                      <td>{m.isCurrentMonth ? "Bulan berjalan" : "Selesai"}</td>
                      <td>{m.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Subtle Incomplete Period Legend */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E3E7E2] pt-3 text-[11px] text-[#5C6B63]">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-full border border-[#123C30]/60 bg-[#AEDB70]"
          />
          <span>Bulan berjalan (periode belum selesai)</span>
        </span>
        <span className="tabular-nums">Satuan: profil</span>
      </div>
    </section>
  );
}

export function AdminRecentBusinessesTable({
  recentBusinesses,
  totalBusinesses,
  onManageAll,
  onInspectBusiness,
}: {
  recentBusinesses: AdminRecentBusiness[];
  totalBusinesses: number;
  onManageAll: () => void;
  onInspectBusiness: (business: AdminRecentBusiness) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const canToggleMore = recentBusinesses.length > 5;
  const displayed = expanded
    ? recentBusinesses
    : recentBusinesses.slice(0, 5);

  return (
    <section
      aria-label="Profil Bisnis Terbaru"
      className="rounded-lg border border-[#E3E7E2] bg-white xl:col-span-7"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E3E7E2] px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-[#172720]">
            Profil Bisnis Terbaru
          </h2>
          <p className="mt-0.5 text-xs text-[#5C6B63]">
            Pendaftaran usaha terakhir yang masuk ke platform
          </p>
        </div>

        <button
          type="button"
          id="admin-btn-manage-all-profiles"
          onClick={onManageAll}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#123C30] transition-colors hover:bg-[#EDF4EE] focus-visible:outline-2 focus-visible:outline-[#123C30]"
        >
          <span>Kelola Semua</span>
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Content */}
      {recentBusinesses.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
          <Layers className="size-5 text-[#5C6B63]" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-[#172720]">
            Belum ada profil bisnis
          </p>
          <p className="mt-0.5 text-xs text-[#5C6B63]">
            Profil UMKM yang didaftarkan akan muncul di daftar ini.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Table */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[600px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E3E7E2] bg-[#F7F8F5]/70 text-[11px] font-medium uppercase tracking-wider text-[#5C6B63]">
                  <th scope="col" className="py-2.5 pl-5 pr-3">
                    Bisnis
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Kategori & Lokasi
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Tanggal
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Publikasi
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Verifikasi
                  </th>
                  <th scope="col" className="py-2.5 pl-3 pr-5 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E7E2]">
                {displayed.map((business) => {
                  const pub = formatPublicationStatus(business.status);
                  const needsReview =
                    business.status === "published" && !business.verified;

                  return (
                    <tr
                      key={business.id}
                      className="transition-colors hover:bg-[#F7F8F5]/70"
                    >
                      <td className="py-3 pl-5 pr-3 font-medium text-[#172720]">
                        <span className="block max-w-[200px] truncate">
                          {business.name}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-[#5C6B63]">
                        <span className="text-[#172720]">
                          {business.category || "-"}
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-[#C8D0C7]">
                          ·
                        </span>
                        <span>{business.location || "-"}</span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs tabular-nums text-[#5C6B63]">
                        {formatAdminDate(business.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 font-medium ${pub.textClass}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`size-1.5 rounded-full ${pub.dotClass}`}
                          />
                          <span>{pub.label}</span>
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs">
                        {business.verified ? (
                          <span className="inline-flex items-center gap-1 font-medium text-[#123C30]">
                            <CheckCircle2
                              className="size-3.5 text-[#123C30]"
                              aria-hidden="true"
                            />
                            <span>Terverifikasi</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-[#5C6B63]">
                            <span
                              aria-hidden="true"
                              className="size-1.5 rounded-full bg-amber-500"
                            />
                            <span>Belum diverifikasi</span>
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right">
                        <button
                          type="button"
                          onClick={() => onInspectBusiness(business)}
                          aria-label={`${needsReview ? "Tinjau verifikasi" : "Lihat detail"} ${business.name}`}
                          className={`inline-flex h-7 items-center rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#123C30] ${
                            needsReview
                              ? "border border-[#123C30]/25 bg-[#EDF4EE] text-[#123C30] hover:bg-[#123C30] hover:text-white"
                              : "border border-[#E3E7E2] bg-white text-[#172720] hover:bg-[#EDF4EE]"
                          }`}
                        >
                          {needsReview ? "Tinjau" : "Detail"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Rows */}
          <div className="divide-y divide-[#E3E7E2] sm:hidden">
            {displayed.map((business) => {
              const pub = formatPublicationStatus(business.status);
              const needsReview =
                business.status === "published" && !business.verified;

              return (
                <div key={business.id} className="space-y-2 px-4 py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#172720]">
                        {business.name}
                      </p>
                      <p className="mt-0.5 text-xs text-[#5C6B63]">
                        {business.category || "-"} · {business.location || "-"}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] tabular-nums text-[#5C6B63]">
                      {formatAdminDate(business.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${pub.textClass}`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-1.5 rounded-full ${pub.dotClass}`}
                        />
                        <span>{pub.label}</span>
                      </span>
                      {business.verified ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[#123C30]">
                          <CheckCircle2 className="size-3" aria-hidden="true" />
                          <span>Terverifikasi</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[#5C6B63]">
                          <span
                            aria-hidden="true"
                            className="size-1.5 rounded-full bg-amber-500"
                          />
                          <span>Belum diverifikasi</span>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectBusiness(business)}
                      className="inline-flex h-7 shrink-0 items-center rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#123C30] hover:bg-[#EDF4EE]"
                    >
                      {needsReview ? "Tinjau" : "Detail"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Honest Count Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E7E2] px-5 py-3 text-xs text-[#5C6B63]">
        <span>
          Menampilkan{" "}
          <strong className="font-medium tabular-nums text-[#172720]">
            {displayed.length}
          </strong>{" "}
          profil terbaru dari{" "}
          <strong className="font-medium tabular-nums text-[#172720]">
            {formatAdminNumber(totalBusinesses)}
          </strong>{" "}
          profil aktif
        </span>

        <div className="flex items-center gap-3">
          {canToggleMore ? (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="font-medium text-[#123C30] hover:underline focus-visible:outline-2 focus-visible:outline-[#123C30]"
            >
              {expanded
                ? "Ringkas (5)"
                : `Tampilkan ${recentBusinesses.length} terbaru`}
            </button>
          ) : null}
          <Link
            href="/explore"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#5C6B63] transition-colors hover:text-[#123C30]"
          >
            <span>Katalog Publik</span>
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
