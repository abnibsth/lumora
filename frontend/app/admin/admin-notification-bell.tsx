"use client";

import { useState } from "react";
import { ArrowRight, Bell, CheckCircle2, ShieldAlert } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AdminOverview } from "@/lib/api";
import styles from "@/components/dashboard/workspace.module.css";

interface AdminNotificationBellProps {
  overview?: AdminOverview;
  onReviewVerification: () => void;
  onOpenUmkm: () => void;
}

function formatNumber(val: number): string {
  return new Intl.NumberFormat("id-ID").format(val);
}

export function AdminNotificationBell({
  overview,
  onReviewVerification,
  onOpenUmkm,
}: AdminNotificationBellProps) {
  const [open, setOpen] = useState(false);
  const unverifiedCount = overview?.metrics.unverifiedPublishedBusinesses ?? 0;

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        aria-label={
          unverifiedCount > 0
            ? `Notifikasi operasional (${unverifiedCount} menunggu verifikasi)`
            : "Notifikasi operasional"
        }
        className="relative flex size-8 shrink-0 items-center justify-center rounded-md border border-[#E3E7E2] bg-white text-[#172720] transition-colors hover:bg-[#EDF4EE] focus-visible:outline-2 focus-visible:outline-[#123C30]"
      >
        <Bell className="size-4" aria-hidden="true" />
        {unverifiedCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#123C30] px-1 text-[10px] font-semibold leading-none tabular-nums text-[#AEDB70]"
          >
            {unverifiedCount > 9 ? "9+" : unverifiedCount}
          </span>
        ) : null}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className={`${styles.portal} w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-[#E3E7E2] p-0 shadow-md`}
      >
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#172720]">
              Notifikasi Operasional
            </span>
            {unverifiedCount > 0 ? (
              <span className="rounded-full bg-[#EDF4EE] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-[#123C30]">
                {unverifiedCount} perlu tinjauan
              </span>
            ) : null}
          </div>
        </div>

        <DropdownMenuSeparator className="m-0 bg-[#E3E7E2]" />

        <div className="p-3">
          {unverifiedCount > 0 ? (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onReviewVerification();
              }}
              className="flex w-full items-start gap-2.5 rounded-md border border-[#E3E7E2] bg-[#F7F8F5] p-3 text-left transition-colors hover:bg-[#EDF4EE] focus-visible:outline-2 focus-visible:outline-[#123C30]"
            >
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-amber-200 bg-amber-50 text-amber-700">
                <ShieldAlert className="size-3.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-[#172720]">
                  {formatNumber(unverifiedCount)} profil menunggu verifikasi
                </span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-[#5C6B63]">
                  Profil bisnis sudah terbit di katalog publik namun belum terverifikasi admin.
                </span>
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#123C30]">
                  <span>Tinjau antrean verifikasi</span>
                  <ArrowRight className="size-3" aria-hidden="true" />
                </span>
              </span>
            </button>
          ) : (
            <div className="flex items-start gap-2.5 rounded-md border border-[#E3E7E2] bg-[#F7F8F5] p-3">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-[#EDF4EE] text-[#123C30]">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-semibold text-[#172720]">
                  Tidak ada antrean tertunda
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#5C6B63]">
                  Seluruh profil bisnis yang terbit saat ini sudah terverifikasi.
                </p>
              </div>
            </div>
          )}

          {overview ? (
            <div className="mt-2.5 flex items-center justify-between px-1 text-[11px] text-[#5C6B63]">
              <span>
                <strong className="font-medium text-[#172720]">
                  {formatNumber(overview.metrics.totalUsers)}
                </strong>{" "}
                pengguna
              </span>
              <span>
                <strong className="font-medium text-[#172720]">
                  {formatNumber(overview.metrics.publishedBusinesses)}
                </strong>{" "}
                profil terbit
              </span>
            </div>
          ) : null}
        </div>

        <DropdownMenuSeparator className="m-0 bg-[#E3E7E2]" />

        <div className="p-1.5">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenUmkm();
            }}
            className="flex h-8 w-full items-center justify-center rounded-md text-xs font-medium text-[#123C30] transition-colors hover:bg-[#EDF4EE]"
          >
            Buka Manajemen UMKM
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
