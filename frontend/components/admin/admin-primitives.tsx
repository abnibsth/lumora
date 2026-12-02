"use client";

import type { ReactNode } from "react";
import { CheckCircle2, type LucideIcon } from "lucide-react";

export function AdminPageHeader({
  title,
  description,
  meta,
  actions,
}: {
  title: string;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-[#172720]">
            {title}
          </h1>
          {meta ? (
            <div className="text-xs text-[#5C6B63]">{meta}</div>
          ) : null}
        </div>
        {description ? (
          <p className="max-w-3xl text-sm text-[#5C6B63]">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </header>
  );
}

export function AdminMetricCard({
  label,
  value,
  meta,
  indicatorTone,
}: {
  label: string;
  value: string | number;
  meta?: string;
  indicatorTone?: "warning" | "success" | "danger";
}) {
  const dotClass =
    indicatorTone === "warning"
      ? "bg-amber-500"
      : indicatorTone === "success"
        ? "bg-[#123C30]"
        : indicatorTone === "danger"
          ? "bg-red-600"
          : null;

  return (
    <div className="rounded-lg border border-[#E3E7E2] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#5C6B63]">{label}</span>
        {dotClass ? (
          <span
            aria-hidden="true"
            className={`size-2 shrink-0 rounded-full ${dotClass}`}
          />
        ) : null}
      </div>
      <div className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-[#172720] sm:text-[30px]">
        {value}
      </div>
      {meta ? <p className="mt-2 text-xs text-[#5C6B63]">{meta}</p> : null}
    </div>
  );
}

export interface AdminTabItem<T extends string = string> {
  value: T;
  label: string;
  count?: number;
}

export function AdminTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel = "Navigasi bagian",
}: {
  tabs: AdminTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="flex items-center gap-1 overflow-x-auto border-b border-[#E3E7E2]"
    >
      {tabs.map((tab) => {
        const isActive = tab.value === value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.value)}
            className={`relative inline-flex h-10 shrink-0 items-center gap-2 px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#123C30] ${
              isActive
                ? "text-[#123C30]"
                : "text-[#5C6B63] hover:text-[#172720]"
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" ? (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[11px] tabular-nums ${
                  isActive
                    ? "bg-[#EDF4EE] font-semibold text-[#123C30]"
                    : "bg-[#F1F4F0] text-[#5C6B63]"
                }`}
              >
                {tab.count}
              </span>
            ) : null}
            {isActive ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-[#123C30]"
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export type AdminStatusTone = "success" | "warning" | "danger" | "neutral";

export function AdminStatusIndicator({
  tone,
  label,
  verifiedIcon = false,
}: {
  tone: AdminStatusTone;
  label: string;
  verifiedIcon?: boolean;
}) {
  if (verifiedIcon && tone === "success") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#123C30]">
        <CheckCircle2 className="size-3.5 shrink-0 text-[#123C30]" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  const styles: Record<AdminStatusTone, { dot: string; text: string }> = {
    success: { dot: "bg-[#123C30]", text: "text-[#172720]" },
    warning: { dot: "bg-amber-500", text: "text-[#5C6B63]" },
    danger: { dot: "bg-red-600", text: "text-red-700" },
    neutral: { dot: "bg-[#94A3B8]", text: "text-[#5C6B63]" },
  };
  const current = styles[tone];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${current.text}`}>
      <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${current.dot}`} />
      <span>{label}</span>
    </span>
  );
}

export function AdminEmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex size-10 items-center justify-center rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] text-[#5C6B63]">
        <Icon className="size-4" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#172720]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#5C6B63]">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function AdminSettingsSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-[#E3E7E2] bg-white">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E3E7E2] px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-[#172720]">
            {title}
          </h2>
          {description ? (
            <p className="mt-0.5 text-xs text-[#5C6B63]">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      <div className="divide-y divide-[#E3E7E2]">{children}</div>
    </section>
  );
}

export function AdminSettingsRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-12 sm:items-start sm:gap-6">
      <div className="sm:col-span-4">
        <div className="text-[13px] font-medium text-[#172720]">{label}</div>
        {description ? (
          <p className="mt-0.5 text-xs leading-relaxed text-[#5C6B63]">
            {description}
          </p>
        ) : null}
      </div>
      <div className="min-w-0 text-sm text-[#172720] sm:col-span-8">
        {children}
      </div>
    </div>
  );
}
