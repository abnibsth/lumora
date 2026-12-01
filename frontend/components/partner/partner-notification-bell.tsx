"use client";

import { useCallback, useState } from "react";
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Handshake,
  MessageSquare,
  XCircle,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  fetchNotifications,
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from "@/lib/api";
import type { Notification } from "@/types/notification";
import styles from "../dashboard/workspace.module.css";

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Baru saja";
  if (mins < 60) return `${mins} mnt lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

function NotificationTypeIcon({ type }: { type: string }) {
  switch (type) {
    case "collab_request_created":
      return <Handshake className="size-3.5 text-[#123C30]" aria-hidden="true" />;
    case "collab_request_accepted":
    case "collab_started":
    case "collab_completed":
      return <CheckCircle2 className="size-3.5 text-emerald-700" aria-hidden="true" />;
    case "collab_request_rejected":
    case "collab_cancelled":
      return <XCircle className="size-3.5 text-rose-700" aria-hidden="true" />;
    case "new_message":
      return <MessageSquare className="size-3.5 text-[#123C30]" aria-hidden="true" />;
    default:
      return <Bell className="size-3.5 text-[#5C6B63]" aria-hidden="true" />;
  }
}

export function PartnerNotificationBell({
  unreadCount,
  isActiveView,
  onNavigate,
  onNavigateToInbox,
  onUnreadCountChange,
}: {
  unreadCount: number;
  isActiveView?: boolean;
  onNavigate: (view: "requests" | "history" | "notifications") => void;
  onNavigateToInbox: (conversationId?: string) => void;
  onUnreadCountChange: (count: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadRecent = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchNotifications({ limit: 6 });
    setLoading(false);
    if (res.ok && res.data) {
      setItems(res.data.items);
      onUnreadCountChange(Number(res.data.unreadCount) || 0);
    } else {
      setError(res.error || "Notifikasi belum dapat dimuat.");
    }
  }, [onUnreadCountChange]);

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (next) {
      void loadRecent();
    }
  }

  async function handleSelect(item: Notification) {
    setOpen(false);
    if (!item.readAt) {
      const res = await markNotificationReadApi(item.id);
      if (res.ok) {
        setItems((prev) =>
          prev.map((n) =>
            n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n,
          ),
        );
        onUnreadCountChange(Math.max(0, unreadCount - 1));
      }
    }

    if (item.targetType === "conversation") {
      onNavigateToInbox(item.targetId || undefined);
    } else if (item.targetType === "history") {
      onNavigate("history");
    } else if (item.targetType === "collaboration") {
      onNavigate("requests");
    } else {
      onNavigate("notifications");
    }
  }

  async function handleMarkAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    const res = await markAllNotificationsReadApi();
    setMarkingAll(false);
    if (res.ok) {
      const now = new Date().toISOString();
      setItems((prev) => prev.map((n) => (n.readAt ? n : { ...n, readAt: now })));
      onUnreadCountChange(0);
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger
        aria-label={
          unreadCount > 0
            ? `Notifikasi (${unreadCount} belum dibaca)`
            : "Notifikasi"
        }
        className={`relative flex size-8 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:outline-2 focus-visible:outline-[#123C30] ${
          isActiveView
            ? "border-[#123C30]/30 bg-[#EDF4EE] text-[#123C30]"
            : "border-[#E3E7E2] bg-white text-[#172720] hover:bg-[#EDF4EE]"
        }`}
      >
        <Bell className="size-4" aria-hidden="true" />
        {unreadCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#123C30] px-1 text-[10px] font-semibold leading-none tabular-nums text-[#AEDB70]"
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        ) : null}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className={`${styles.portal} w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-[#E3E7E2] p-0 shadow-md`}
      >
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#172720]">Notifikasi</span>
            {unreadCount > 0 ? (
              <span className="rounded-full bg-[#EDF4EE] px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-[#123C30]">
                {unreadCount} baru
              </span>
            ) : null}
          </div>
          {unreadCount > 0 ? (
            <button
              type="button"
              disabled={markingAll}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#123C30] transition-colors hover:bg-[#EDF4EE] disabled:opacity-50"
            >
              <CheckCheck className="size-3" aria-hidden="true" />
              <span>Tandai dibaca</span>
            </button>
          ) : null}
        </div>

        <DropdownMenuSeparator className="m-0 bg-[#E3E7E2]" />

        <div className="max-h-80 overflow-y-auto divide-y divide-[#E3E7E2]/70">
          {loading ? (
            <div className="space-y-2.5 p-3.5" aria-busy="true" aria-label="Memuat notifikasi">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-[#F1F4F0]" />
                  <div className="h-3 w-full animate-pulse rounded bg-[#F1F4F0]" />
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="p-4 text-center">
              <p className="text-xs text-rose-700">{error}</p>
              <button
                type="button"
                onClick={() => void loadRecent()}
                className="mt-2 text-xs font-medium text-[#123C30] hover:underline"
              >
                Coba lagi
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-xs font-medium text-[#172720]">Belum ada notifikasi</p>
              <p className="mt-0.5 text-[11px] text-[#5C6B63]">
                Pembaruan kolaborasi dan pesan akan muncul di sini.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const unread = !item.readAt;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleSelect(item)}
                  className={`flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors hover:bg-[#F7F8F5] focus-visible:bg-[#EDF4EE] focus-visible:outline-none ${
                    unread ? "bg-[#EDF4EE]/45" : "bg-white"
                  }`}
                >
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-[#E3E7E2] bg-white">
                    <NotificationTypeIcon type={item.type} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[#172720]">
                        {item.title}
                      </span>
                      {unread ? (
                        <span
                          aria-label="Belum dibaca"
                          className="size-1.5 shrink-0 rounded-full bg-[#123C30]"
                        />
                      ) : null}
                    </span>
                    <span className="mt-0.5 line-clamp-2 block text-[11px] leading-4 text-[#5C6B63]">
                      {item.body}
                    </span>
                    <span className="mt-1 block text-[10px] text-[#5C6B63]/80">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        <DropdownMenuSeparator className="m-0 bg-[#E3E7E2]" />

        <div className="p-1.5">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onNavigate("notifications");
            }}
            className="flex h-8 w-full items-center justify-center rounded-md text-xs font-medium text-[#123C30] transition-colors hover:bg-[#EDF4EE]"
          >
            Lihat semua notifikasi
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
