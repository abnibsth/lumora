"use client";

import type { ReactNode } from "react";
import {
  Bookmark,
  Building2,
  Compass,
  Handshake,
  History,
  LayoutDashboard,
  MessageSquare,
  Settings,
  SlidersHorizontal,
} from "lucide-react";
import {
  SharedWorkspaceShell,
  type SharedNavGroup,
} from "@/components/dashboard/shared-workspace-shell";
import type { PartnerDashboardView } from "@/types/partner";
import type { User } from "@/types/user";
import { PartnerNotificationBell } from "./partner-notification-bell";

const titles: Record<PartnerDashboardView, string> = {
  dashboard: "Dashboard Mitra",
  explore: "Jelajahi UMKM",
  saved: "Bisnis Tersimpan",
  profile: "Profil Mitra",
  preferences: "Preferensi Kemitraan",
  requests: "Permintaan Kolaborasi",
  inbox: "Pesan",
  history: "Riwayat Kemitraan",
  notifications: "Notifikasi",
  settings: "Pengaturan Akun",
};

export function PartnerShell({
  user,
  view,
  onViewChange,
  onNavigateToInbox,
  onLogout,
  logoutPending,
  savedCount = 0,
  pendingRequestsCount = 0,
  unreadMessageCount = 0,
  unreadNotifCount = 0,
  onUnreadCountChange,
  defaultSidebarOpen = true,
  children,
}: {
  user: User;
  view: PartnerDashboardView;
  onViewChange: (view: PartnerDashboardView) => void;
  onNavigateToInbox: (conversationId?: string) => void;
  onLogout: () => void;
  logoutPending?: boolean;
  savedCount?: number;
  pendingRequestsCount?: number;
  unreadMessageCount?: number;
  unreadNotifCount?: number;
  onUnreadCountChange: (count: number) => void;
  defaultSidebarOpen?: boolean;
  children: ReactNode;
}) {
  const navGroups: SharedNavGroup<PartnerDashboardView>[] = [
    {
      label: "Menu utama",
      items: [
        { label: "Dashboard", view: "dashboard", icon: LayoutDashboard },
        { label: "Jelajahi UMKM", view: "explore", icon: Compass },
        {
          label: "Bisnis Tersimpan",
          view: "saved",
          icon: Bookmark,
          count: savedCount > 0 ? savedCount : undefined,
        },
      ],
    },
    {
      label: "Kemitraan & komunikasi",
      items: [
        { label: "Profil Mitra", view: "profile", icon: Building2 },
        {
          label: "Preferensi Kemitraan",
          view: "preferences",
          icon: SlidersHorizontal,
        },
        {
          label: "Permintaan Kolaborasi",
          view: "requests",
          icon: Handshake,
          count: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
        },
        {
          label: "Pesan",
          view: "inbox",
          icon: MessageSquare,
          count: unreadMessageCount > 0 ? unreadMessageCount : undefined,
        },
        { label: "Riwayat Kemitraan", view: "history", icon: History },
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
      homeView="dashboard"
      navLabel="Navigasi workspace mitra"
      navGroups={navGroups}
      accountMenuItems={[
        {
          label: "Profil Mitra",
          icon: Building2,
          onSelect: () => onViewChange("profile"),
        },
        {
          label: "Preferensi Kemitraan",
          icon: SlidersHorizontal,
          onSelect: () => onViewChange("preferences"),
        },
        {
          label: "Pengaturan akun",
          icon: Settings,
          onSelect: () => onViewChange("settings"),
        },
      ]}
      headerActions={
        <PartnerNotificationBell
          unreadCount={unreadNotifCount}
          isActiveView={view === "notifications"}
          onNavigate={onViewChange}
          onNavigateToInbox={onNavigateToInbox}
          onUnreadCountChange={onUnreadCountChange}
        />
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
