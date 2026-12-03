"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AccountSettings } from "@/components/dashboard/account-settings";
import { MessagingWorkspace } from "@/components/messaging/messaging-workspace";
import { PartnerShell } from "./partner-shell";
import { PartnerOverview } from "./partner-overview";
import { PartnerExploreView } from "./partner-explore-view";
import { PartnerSavedView } from "./partner-saved-view";
import { PartnerProfileView } from "./partner-profile-view";
import { PartnerPreferencesView } from "./partner-preferences-view";
import { PartnerRequestsView } from "./partner-requests-view";
import { PartnerHistoryView } from "./partner-history-view";
import { PartnerNotificationsView } from "./partner-notifications-view";
import {
  addBookmarkApi,
  fetchBookmarks,
  fetchInboxUnreadSummary,
  fetchIncomingCollaborations,
  fetchPartnerMatches,
  fetchUnreadNotificationCount,
  logoutApi,
  removeBookmarkApi,
} from "@/lib/api";
import { ROUTES } from "@/lib/constants";
import type { Business } from "@/types/business";
import type {
  PartnerDashboardView,
  PartnerProfile,
  PartnerPreferences,
  BusinessMatchList,
} from "@/types/partner";
import type { User } from "@/types/user";

function resolvePartnerView(raw: string | null): PartnerDashboardView {
  switch (raw) {
    case "explore":
    case "saved":
    case "profile":
    case "preferences":
    case "requests":
    case "inbox":
    case "history":
    case "notifications":
    case "settings":
      return raw;
    case "dashboard":
    default:
      return "dashboard";
  }
}

export function PartnerDashboard({
  user: initialUser,
  initialView,
  initialProfile,
  initialPreferences,
  initialMatches,
  initialMatchesError,
  initialBookmarks,
  recentBusinesses,
  defaultSidebarOpen = true,
}: {
  user: User;
  initialView?: string;
  initialProfile: PartnerProfile;
  initialPreferences: PartnerPreferences;
  initialMatches?: BusinessMatchList;
  initialMatchesError?: string;
  initialBookmarks: Business[];
  recentBusinesses: Business[];
  defaultSidebarOpen?: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryView = searchParams.get("view") || initialView || null;
  const queryConversation = searchParams.get("conversation") || undefined;
  const queryBusinessSlug = searchParams.get("businessSlug") || undefined;

  const [view, setView] = useState<PartnerDashboardView>(() =>
    resolvePartnerView(queryView),
  );
  const [user, setUser] = useState<User>(initialUser);
  const [profile, setProfile] = useState<PartnerProfile>(initialProfile);
  const [preferences, setPreferences] =
    useState<PartnerPreferences>(initialPreferences);
  const [matches, setMatches] = useState<BusinessMatchList | undefined>(
    initialMatches,
  );
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [matchesError, setMatchesError] = useState<string | null>(
    initialMatchesError ?? null,
  );
  const [selectedConversationId, setSelectedConversationId] = useState<
    string | undefined
  >(queryConversation);
  const [targetBusinessSlug, setTargetBusinessSlug] = useState<
    string | undefined
  >(queryBusinessSlug);
  const [bookmarks, setBookmarks] = useState<Business[]>(initialBookmarks);
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const [logoutPending, setLogoutPending] = useState(false);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [unreadMessageCount, setUnreadMessageCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [, startTransition] = useTransition();

  const refreshMatches = useCallback(async () => {
    setMatchesLoading(true);
    setMatchesError(null);
    const res = await fetchPartnerMatches({ limit: 6 });
    setMatchesLoading(false);
    if (res.ok && res.data) {
      setMatches(res.data);
    } else {
      setMatchesError(res.error || "Rekomendasi kemitraan gagal dimuat.");
    }
  }, []);

  function handleViewChange(nextView: PartnerDashboardView) {
    setView(nextView);
    if (nextView !== "inbox") {
      setTargetBusinessSlug(undefined);
    }
    startTransition(() => {
      const url =
        nextView === "dashboard" ? "/dashboard" : `/dashboard?view=${nextView}`;
      router.push(url, { scroll: false });
    });
  }

  function handleOpenConversation(convId?: string) {
    setTargetBusinessSlug(undefined);
    if (convId) {
      setSelectedConversationId(convId);
    }
    setView("inbox");
    startTransition(() => {
      const url = convId
        ? `/dashboard?view=inbox&conversation=${encodeURIComponent(convId)}`
        : "/dashboard?view=inbox";
      router.push(url, { scroll: false });
    });
  }

  function handleOpenDirectMessage(businessSlug: string) {
    setSelectedConversationId(undefined);
    setTargetBusinessSlug(businessSlug);
    setView("inbox");
    startTransition(() => {
      router.push(
        `/dashboard?view=inbox&businessSlug=${encodeURIComponent(businessSlug)}`,
        { scroll: false },
      );
    });
  }

  const refreshBadges = useCallback(async () => {
    const [notifRes, inboxRes, pendingRes] = await Promise.all([
      fetchUnreadNotificationCount(),
      fetchInboxUnreadSummary(),
      fetchIncomingCollaborations({ status: "pending", limit: 1 }),
    ]);
    if (notifRes.ok && typeof notifRes.unreadCount === "number") {
      setUnreadNotifCount(notifRes.unreadCount);
    }
    if (inboxRes.ok && inboxRes.summary) {
      setUnreadMessageCount(inboxRes.summary.unreadConversations);
    }
    if (pendingRes.ok && pendingRes.data) {
      setPendingRequestsCount(pendingRes.data.total);
    }
  }, []);

  useEffect(() => {
    void refreshBadges();
  }, [view, refreshBadges]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        void refreshBadges();
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [refreshBadges]);

  // Sync state if query param changes externally (e.g., deep link or back/forward navigation)
  useEffect(() => {
    setView(resolvePartnerView(queryView));
    if (queryConversation) {
      setSelectedConversationId(queryConversation);
    }
    if (queryBusinessSlug) {
      setTargetBusinessSlug(queryBusinessSlug);
    }
  }, [queryView, queryConversation, queryBusinessSlug]);

  async function handleToggleBookmark(slug: string) {
    const isSaved = bookmarks.some((b) => b.slug === slug);
    setPendingSlug(slug);

    if (isSaved) {
      const result = await removeBookmarkApi(slug);
      setPendingSlug(null);
      if (result.ok) {
        setBookmarks((current) => current.filter((b) => b.slug !== slug));
      }
    } else {
      const result = await addBookmarkApi(slug);
      setPendingSlug(null);
      if (result.ok) {
        const target =
          recentBusinesses.find((b) => b.slug === slug) ??
          matches?.items.find((m) => m.business.slug === slug)?.business;
        if (target) {
          setBookmarks((current) => [target, ...current]);
        } else {
          const fresh = await fetchBookmarks();
          if (fresh.ok && fresh.data) {
            setBookmarks(fresh.data.items);
          }
        }
      }
    }
  }

  async function handleLogout() {
    setLogoutPending(true);
    await logoutApi();
    router.push(ROUTES.home);
    router.refresh();
  }

  return (
    <PartnerShell
      user={user}
      view={view}
      onViewChange={handleViewChange}
      onNavigateToInbox={handleOpenConversation}
      onLogout={handleLogout}
      logoutPending={logoutPending}
      savedCount={bookmarks.length}
      pendingRequestsCount={pendingRequestsCount}
      unreadMessageCount={unreadMessageCount}
      unreadNotifCount={unreadNotifCount}
      onUnreadCountChange={setUnreadNotifCount}
      defaultSidebarOpen={defaultSidebarOpen}
    >
      <div className="space-y-4">
        {view === "dashboard" ? (
          <PartnerOverview
            user={user}
            profile={profile}
            preferences={preferences}
            bookmarks={bookmarks}
            matches={matches}
            matchesLoading={matchesLoading}
            matchesError={matchesError}
            onRetryMatches={() => void refreshMatches()}
            onNavigate={handleViewChange}
            onOpenConversation={handleOpenConversation}
            onToggleBookmark={handleToggleBookmark}
            pendingSlug={pendingSlug}
          />
        ) : null}

        {view === "explore" ? (
          <PartnerExploreView
            initialBusinesses={recentBusinesses}
            savedSlugs={new Set(bookmarks.map((b) => b.slug))}
            onToggleBookmark={handleToggleBookmark}
            pendingSlug={pendingSlug}
            preferences={preferences}
            user={user}
          />
        ) : null}

        {view === "saved" ? (
          <PartnerSavedView
            bookmarks={bookmarks}
            onNavigate={handleViewChange}
            onToggleBookmark={handleToggleBookmark}
            pendingSlug={pendingSlug}
          />
        ) : null}

        {view === "profile" ? (
          <PartnerProfileView
            user={user}
            initialProfile={profile}
            onProfileUpdated={(updated) => setProfile(updated)}
          />
        ) : null}

        {view === "preferences" ? (
          <PartnerPreferencesView
            initialPreferences={preferences}
            onPreferencesUpdated={(updated) => {
              setPreferences(updated);
              void refreshMatches();
            }}
          />
        ) : null}

        {view === "requests" ? (
          <PartnerRequestsView
            user={user}
            onNavigateToInbox={handleOpenConversation}
            onOpenDirectMessage={handleOpenDirectMessage}
            onStatusChanged={() => {
              void refreshBadges();
            }}
          />
        ) : null}

        {view === "inbox" ? (
          <MessagingWorkspace
            user={user}
            initialConversationId={selectedConversationId}
            initialBusinessSlug={targetBusinessSlug}
            onExplore={() => handleViewChange("explore")}
            onNavigateRequests={() => handleViewChange("requests")}
            onNavigateHistory={() => handleViewChange("history")}
            onUnreadChange={setUnreadMessageCount}
          />
        ) : null}

        {view === "history" ? (
          <PartnerHistoryView
            user={user}
            onNavigateToInbox={handleOpenConversation}
            onOpenDirectMessage={handleOpenDirectMessage}
            onNavigateToRequests={() => handleViewChange("requests")}
            onStatusChanged={() => {
              void refreshBadges();
            }}
          />
        ) : null}

        {view === "notifications" ? (
          <PartnerNotificationsView
            user={user}
            onNavigate={(v) => handleViewChange(v)}
            onNavigateToInbox={handleOpenConversation}
            onUnreadCountChange={(c) => setUnreadNotifCount(c)}
          />
        ) : null}

        {view === "settings" ? (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#172720] sm:text-[26px]">
                Pengaturan Akun
              </h1>
              <p className="mt-1 text-sm text-[#5C6B63]">
                Perbarui nama pengguna, ubah kata sandi, atau kelola akun LUMORA Anda.
              </p>
            </div>
            <AccountSettings
              user={user}
              onUserChange={(updated) => setUser(updated)}
            />
          </div>
        ) : null}
      </div>
    </PartnerShell>
  );
}
