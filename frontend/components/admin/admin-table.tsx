"use client";

import type { ReactNode } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from "lucide-react";

export function AdminTableToolbar({
  children,
  actions,
}: {
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-1 flex-wrap items-center gap-2.5">{children}</div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

export function AdminSearchInput({
  id,
  value,
  onChange,
  placeholder,
  ariaLabel,
  className = "w-full sm:w-72",
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#5C6B63]"
        aria-hidden="true"
      />
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="h-9 w-full rounded-lg border border-[#E3E7E2] bg-white pl-9 pr-8 text-[13px] text-[#172720] placeholder:text-[#5C6B63] transition-colors focus:border-[#123C30] focus:outline-none"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Hapus pencarian"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#5C6B63] transition-colors hover:bg-[#EDF4EE] hover:text-[#172720]"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export interface AdminFilterOption {
  value: string;
  label: string;
}

export function AdminFilterDropdown({
  id,
  label,
  value,
  onChange,
  options,
  className = "",
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: AdminFilterOption[];
  className?: string;
}) {
  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <select
        id={id}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 appearance-none rounded-lg border border-[#E3E7E2] bg-white pl-3 pr-8 text-[13px] font-medium text-[#172720] transition-colors hover:border-[#C8D0C7] focus:border-[#123C30] focus:outline-none"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#5C6B63]"
        aria-hidden="true"
      />
    </div>
  );
}

export function AdminDataTable({
  error,
  onRetry,
  footer,
  children,
}: {
  error?: string | null;
  onRetry?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-[#E3E7E2] bg-white">
      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-red-200 bg-red-50 px-5 py-3 text-xs text-red-800"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </span>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="font-semibold text-red-800 underline hover:no-underline"
            >
              Coba lagi
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="overflow-x-auto">{children}</div>
      {footer ? (
        <div className="border-t border-[#E3E7E2] bg-white px-5 py-3">{footer}</div>
      ) : null}
    </section>
  );
}

export function AdminPagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  currentCount,
  itemLabel = "data",
  loading = false,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  currentCount: number;
  itemLabel?: string;
  loading?: boolean;
  onPageChange: (nextPage: number) => void;
}) {
  const start = currentCount > 0 ? (page - 1) * pageSize + 1 : 0;
  const end = currentCount > 0 ? Math.min((page - 1) * pageSize + currentCount, totalItems) : 0;

  return (
    <div className="flex flex-col gap-3 text-xs text-[#5C6B63] sm:flex-row sm:items-center sm:justify-between">
      <div className="tabular-nums">
        {totalItems > 0 ? (
          <>
            Menampilkan{" "}
            <strong className="font-medium text-[#172720]">
              {start}–{end}
            </strong>{" "}
            dari{" "}
            <strong className="font-medium text-[#172720]">
              {new Intl.NumberFormat("id-ID").format(totalItems)}
            </strong>{" "}
            {itemLabel}
          </>
        ) : (
          <span>0 {itemLabel}</span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1 || loading}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          <span>Sebelumnya</span>
        </button>

        <span className="px-1.5 font-medium tabular-nums text-[#172720]">
          {page} / {Math.max(1, totalPages)}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages || loading}
          className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span>Berikutnya</span>
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
