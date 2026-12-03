"use client";

import type { ReactNode } from "react";
import {
  BookOpen,
  ClipboardList,
  Handshake,
  LayoutDashboard,
  MessageSquare,
  PanelsTopLeft,
  Settings,
  Sparkles,
  Store,
  TrendingUp,
} from "lucide-react";
import { PartnerNotificationBell } from "@/components/partner/partner-notification-bell";
import type { WorkspaceView } from "@/lib/dashboard";
import type { User } from "@/types/user";
import {
  SharedWorkspaceShell,
  type SharedNavGroup,
} from "./shared-workspace-shell";

const titles: Record<WorkspaceView, string> = {
  overview: "Dashboard",
  profiles: "Profil Bisnis",
  story: "Cerita Usaha",
  canvas: "Business Model Canvas",
  saved: "Peluang & Mitra",
  requests: "Permintaan Kolaborasi",
  inbox: "Pesan",
  history: "Riwayat Kemitraan",
  notifications: "Notifikasi",
  ai: "Lumora AI",
  analytics: "Analitik Profil",
  settings: "Pengaturan Akun",
};

type ShellProps = {
  user: User;
  view: WorkspaceView;
  onViewChange: (view: WorkspaceView) => void;
  onNavigateToInbox?: (conversationId?: string) => void;
  onLogout: () => void;
  logoutPending?: boolean;
  unreadMessageCount?: number;
  unreadNotifCount?: number;
  pendingRequestsCount?: number;
  onUnreadNotifCountChange?: (count: number) => void;
  defaultSidebarOpen?: boolean;
  children: ReactNode;
};

export function WorkspaceShell({
  user,
  view,
  onViewChange,
  onNavigateToInbox,
  onLogout,
  logoutPending,
  unreadMessageCount = 0,
  unreadNotifCount = 0,
  pendingRequestsCount = 0,
  onUnreadNotifCountChange,
  defaultSidebarOpen = true,
  children,
}: ShellProps) {
  const umkmNavGroups: SharedNavGroup<WorkspaceView>[] = [
    {
      label: "Menu utama",
      items: [
        { label: "Dashboard", view: "overview", icon: LayoutDashboard },
        { label: "Profil Bisnis", view: "profiles", icon: Store },
        { label: "Cerita Usaha", view: "story", icon: BookOpen },
        { label: "Business Model Canvas", view: "canvas", icon: PanelsTopLeft },
      ],
    },
    {
      label: "Pengembangan bisnis",
      items: [
        { label: "Peluang Kemitraan", view: "saved", icon: Handshake },
        {
          label: "Permintaan Kolaborasi",
          view: "requests",
          icon: ClipboardList,
          count: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
        },
        {
          label: "Pesan",
          view: "inbox",
          icon: MessageSquare,
          count: unreadMessageCount > 0 ? unreadMessageCount : undefined,
        },
        { label: "Analitik Profil", view: "analytics", icon: TrendingUp },
        { label: "Lumora AI", view: "ai", icon: Sparkles },
      ],
    },
    {
      label: "Akun",
      items: [{ label: "Pengaturan Akun", view: "settings", icon: Settings }],
    },
  ];

  return (
    <SharedWorkspaceShell
      user={user}
      title={titles[view]}
      activeView={view}
      homeView="overview"
      navLabel="Navigasi workspace"
      navGroups={umkmNavGroups}
      accountMenuItems={[
        {
          label: "Pengaturan akun",
          icon: Settings,
          onSelect: () => onViewChange("settings"),
        },
      ]}
      headerActions={
        onNavigateToInbox && onUnreadNotifCountChange ? (
          <PartnerNotificationBell
            unreadCount={unreadNotifCount}
            isActiveView={view === "notifications"}
            onNavigate={(next) => onViewChange(next)}
            onNavigateToInbox={onNavigateToInbox}
            onUnreadCountChange={onUnreadNotifCountChange}
          />
        ) : undefined
      }
      onNavigate={onViewChange}
      onLogout={onLogout}
      logoutPending={logoutPending}
      defaultSidebarOpen={defaultSidebarOpen}
    >
      {children}
    </SharedWorkspaceShell>
  );
}
