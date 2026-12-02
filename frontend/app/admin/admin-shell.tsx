"use client";

import { useState, createContext, useContext, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  PanelsTopLeft,
  Store,
  BookOpen,
  Handshake,
  CircleHelp,
  Images,
  Users,
  Settings,
  ShieldCheck,
} from "lucide-react";
import {
  SharedWorkspaceShell,
  type SharedNavGroup,
} from "@/components/dashboard/shared-workspace-shell";
import { fetchAdminOverview, logoutApi, type AdminOverview } from "@/lib/api";
import type { User } from "@/types/user";
import { AdminNotificationBell } from "./admin-notification-bell";
import HomepageEditor from "./homepage-editor";
import BusinessManagementView from "./business-management-view";
import BusinessStoriesView from "./business-stories-view";
import BusinessPartnershipsView from "./business-partnerships-view";
import FaqManagementView from "./faq-management-view";
import MediaLibraryView from "./media-library-view";
import UserManagementView from "./user-management-view";
import WebsiteSettingsView from "./website-settings-view";

export type AdminViewKey =
  | "dashboard"
  | "umkm"
  | "partners"
  | "verification"
  | "users"
  | "homepage"
  | "stories"
  | "faq"
  | "media"
  | "settings";

// Preserve numeric tab indices (0..8) for existing URL links such as /admin?tab=1
const TAB_TO_VIEW: Record<number, AdminViewKey> = {
  0: "dashboard",
  1: "homepage",
  2: "umkm",
  3: "stories",
  4: "partners",
  5: "faq",
  6: "media",
  7: "users",
  8: "settings",
};

const VIEW_TO_TAB: Record<AdminViewKey, number> = {
  dashboard: 0,
  homepage: 1,
  umkm: 2,
  verification: 2,
  stories: 3,
  partners: 4,
  faq: 5,
  media: 6,
  users: 7,
  settings: 8,
};

const VIEW_TITLES: Record<AdminViewKey, string> = {
  dashboard: "Dashboard",
  umkm: "Manajemen UMKM",
  partners: "Peluang & Mitra",
  verification: "Verifikasi Bisnis",
  users: "Pengguna & Role",
  homepage: "Manajemen Beranda",
  stories: "Cerita Usaha",
  faq: "FAQ",
  media: "Media Library",
  settings: "Pengaturan Website",
};

interface AdminNavContextType {
  activeTab: number;
  activeView: AdminViewKey;
  overview?: AdminOverview;
  refreshOverview: () => Promise<void>;
  setActiveTab: (tab: number) => void;
  tabFilter: string | null;
  setTabFilter: (filter: string | null) => void;
  tabSearch: string | null;
  setTabSearch: (search: string | null) => void;
  navigateToTab: (
    tab: number,
    filter?: string | null,
    search?: string | null,
  ) => void;
  navigateToView: (
    view: AdminViewKey,
    options?: { filter?: string | null; search?: string | null },
  ) => void;
}

const AdminNavContext = createContext<AdminNavContextType>({
  activeTab: 0,
  activeView: "dashboard",
  overview: undefined,
  refreshOverview: async () => {},
  setActiveTab: () => {},
  tabFilter: null,
  setTabFilter: () => {},
  tabSearch: null,
  setTabSearch: () => {},
  navigateToTab: () => {},
  navigateToView: () => {},
});

export function useAdminNav() {
  return useContext(AdminNavContext);
}

export default function AdminShell({
  children,
  user,
  overview,
  initialTab = 0,
  defaultSidebarOpen = true,
}: {
  children: ReactNode;
  user: User;
  overview?: AdminOverview;
  initialTab?: number;
  defaultSidebarOpen?: boolean;
}) {
  const initialView = TAB_TO_VIEW[initialTab] ?? "dashboard";
  const [activeView, setActiveView] = useState<AdminViewKey>(initialView);
  const [liveOverview, setLiveOverview] = useState<AdminOverview | undefined>(
    overview,
  );
  const [tabFilter, setTabFilter] = useState<string | null>(null);
  const [tabSearch, setTabSearch] = useState<string | null>(null);
  const [logoutPending, setLogoutPending] = useState(false);
  const router = useRouter();

  const activeTab = VIEW_TO_TAB[activeView];
  const unverifiedCount =
    liveOverview?.metrics.unverifiedPublishedBusinesses ?? 0;

  async function refreshOverview() {
    const res = await fetchAdminOverview();
    if (res.ok && res.data) {
      setLiveOverview(res.data);
    }
  }

  function navigateToView(
    view: AdminViewKey,
    options?: { filter?: string | null; search?: string | null },
  ) {
    setActiveView(view);
    if (view === "verification") {
      setTabFilter("unverified");
    } else if (options && "filter" in options) {
      setTabFilter(options.filter ?? null);
    } else {
      setTabFilter(null);
    }
    if (options && "search" in options) {
      setTabSearch(options.search ?? null);
    } else {
      setTabSearch(null);
    }
  }

  function navigateToTab(
    tab: number,
    filter?: string | null,
    search?: string | null,
  ) {
    if (tab === 2 && filter === "unverified") {
      navigateToView("verification", { filter: "unverified", search: search ?? null });
      return;
    }
    const targetView = TAB_TO_VIEW[tab] ?? "dashboard";
    navigateToView(targetView, { filter: filter ?? null, search: search ?? null });
  }

  function setActiveTab(tab: number) {
    navigateToTab(tab);
  }

  async function logout() {
    if (logoutPending) return;
    setLogoutPending(true);
    const ok = await logoutApi();
    setLogoutPending(false);
    if (ok) {
      router.replace("/admin/login");
      router.refresh();
    }
  }

  const navGroups: SharedNavGroup<AdminViewKey>[] = [
    {
      label: "Overview",
      items: [{ label: "Dashboard", view: "dashboard", icon: LayoutDashboard }],
    },
    {
      label: "Manajemen Platform",
      items: [
        { label: "Manajemen UMKM", view: "umkm", icon: Store },
        { label: "Peluang & Mitra", view: "partners", icon: Handshake },
        {
          label: "Verifikasi Bisnis",
          view: "verification",
          icon: ShieldCheck,
          count: unverifiedCount > 0 ? unverifiedCount : undefined,
        },
        { label: "Pengguna & Role", view: "users", icon: Users },
      ],
    },
    {
      label: "Manajemen Konten",
      items: [
        { label: "Manajemen Beranda", view: "homepage", icon: PanelsTopLeft },
        { label: "Cerita Usaha", view: "stories", icon: BookOpen },
        { label: "FAQ", view: "faq", icon: CircleHelp },
        { label: "Media Library", view: "media", icon: Images },
      ],
    },
    {
      label: "Sistem",
      items: [
        { label: "Pengaturan Website", view: "settings", icon: Settings },
      ],
    },
  ];

  const activeTitle = VIEW_TITLES[activeView];

  const breadcrumbNode = (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
      <button
        type="button"
        onClick={() => navigateToView("dashboard")}
        className="text-xs font-medium text-[#5C6B63] transition-colors hover:text-[#172720]"
      >
        Admin
      </button>
      <span aria-hidden="true" className="text-xs text-[#C8D0C7]">
        /
      </span>
      <span className="truncate text-sm font-semibold tracking-tight text-[#172720]">
        {activeTitle}
      </span>
    </nav>
  );

  return (
    <AdminNavContext.Provider
      value={{
        activeTab,
        activeView,
        overview: liveOverview,
        refreshOverview,
        setActiveTab,
        tabFilter,
        setTabFilter,
        tabSearch,
        setTabSearch,
        navigateToTab,
        navigateToView,
      }}
    >
      <SharedWorkspaceShell
        user={user}
        title={activeTitle}
        titleNode={breadcrumbNode}
        activeView={activeView}
        homeView="dashboard"
        navLabel="Navigasi administrasi LUMORA"
        navGroups={navGroups}
        accountMenuItems={[
          {
            label: "Pengguna & Role",
            icon: Users,
            onSelect: () => navigateToView("users"),
          },
          {
            label: "Pengaturan Website",
            icon: Settings,
            onSelect: () => navigateToView("settings"),
          },
        ]}
        headerActions={
          <AdminNotificationBell
            overview={liveOverview}
            onReviewVerification={() => navigateToView("verification")}
            onOpenUmkm={() => navigateToView("umkm")}
          />
        }
        footerLinkLabel="Lihat Website Publik"
        footerLinkNewTab
        mainId="admin-main"
        onNavigate={(view) => navigateToView(view)}
        onLogout={() => void logout()}
        logoutPending={logoutPending}
        defaultSidebarOpen={defaultSidebarOpen}
      >
        {activeView === "dashboard" ? (
          children
        ) : activeView === "homepage" ? (
          <HomepageEditor />
        ) : activeView === "umkm" || activeView === "verification" ? (
          <BusinessManagementView
            mode={activeView === "verification" ? "verification" : "umkm"}
            overview={liveOverview}
            initialFilter={activeView === "verification" ? "unverified" : tabFilter}
            initialSearch={tabSearch}
            onClearFilter={() => {
              setTabFilter(null);
              setTabSearch(null);
              if (activeView === "verification") {
                setActiveView("umkm");
              }
            }}
            onVerificationChanged={() => {
              void refreshOverview();
            }}
          />
        ) : activeView === "stories" ? (
          <BusinessStoriesView overview={liveOverview} />
        ) : activeView === "partners" ? (
          <BusinessPartnershipsView overview={liveOverview} />
        ) : activeView === "faq" ? (
          <FaqManagementView overview={liveOverview} />
        ) : activeView === "media" ? (
          <MediaLibraryView overview={liveOverview} />
        ) : activeView === "users" ? (
          <UserManagementView user={user} overview={liveOverview} />
        ) : (
          <WebsiteSettingsView overview={liveOverview} />
        )}
      </SharedWorkspaceShell>
    </AdminNavContext.Provider>
  );
}
