"use client";

import type { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function AdminDetailDrawer({
  open,
  onOpenChange,
  title,
  description,
  headerActions,
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  headerActions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-lg border border-[#E3E7E2] bg-white p-0 shadow-lg">
        <DialogHeader className="shrink-0 border-b border-[#E3E7E2] bg-white px-6 py-4 pr-12 text-left">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <DialogTitle className="text-lg font-semibold tracking-tight text-[#172720]">
                {title}
              </DialogTitle>
              {description ? (
                <DialogDescription className="text-xs text-[#5C6B63]">
                  {description}
                </DialogDescription>
              ) : (
                <DialogDescription className="sr-only">
                  Detail informasi item terpilih
                </DialogDescription>
              )}
            </div>
            {headerActions ? (
              <div className="flex shrink-0 items-center gap-2">
                {headerActions}
              </div>
            ) : null}
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>

        {footer ? (
          <div className="shrink-0 border-t border-[#E3E7E2] bg-[#F7F8F5] px-6 py-3.5">
            {footer}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function AdminConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Batal",
  tone = "primary",
  pending = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  pending?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md gap-0 overflow-hidden rounded-lg border border-[#E3E7E2] bg-white p-0 shadow-lg">
        <DialogHeader className="px-6 pb-4 pt-5 text-left">
          <DialogTitle className="text-base font-semibold text-[#172720]">
            {title}
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-sm leading-relaxed text-[#5C6B63]">
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-end gap-2 border-t border-[#E3E7E2] bg-[#F7F8F5] px-6 py-3.5">
          <button
            type="button"
            disabled={pending}
            onClick={() => onOpenChange(false)}
            className="inline-flex h-9 items-center rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-[13px] font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className={`inline-flex h-9 items-center rounded-lg px-4 text-[13px] font-medium text-white transition-colors disabled:opacity-50 ${
              tone === "danger"
                ? "bg-red-600 hover:bg-red-700"
                : "bg-[#123C30] hover:bg-[#0D2E25]"
            }`}
          >
            {pending ? "Memproses..." : confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
