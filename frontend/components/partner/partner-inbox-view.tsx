"use client";

import { MessagingWorkspace } from "@/components/messaging/messaging-workspace";
import type { User } from "@/types/user";

export function PartnerInboxView({
  user,
  initialConversationId,
  initialBusinessSlug,
  onExplore,
  onNavigateRequests,
  onNavigateHistory,
  onUnreadChange,
}: {
  user: User;
  initialConversationId?: string;
  initialBusinessSlug?: string;
  onExplore?: () => void;
  onNavigateRequests?: () => void;
  onNavigateHistory?: () => void;
  onUnreadChange?: (unreadConversations: number) => void;
}) {
  return (
    <MessagingWorkspace
      user={user}
      initialConversationId={initialConversationId}
      initialBusinessSlug={initialBusinessSlug}
      onExplore={onExplore}
      onNavigateRequests={onNavigateRequests}
      onNavigateHistory={onNavigateHistory}
      onUnreadChange={onUnreadChange}
    />
  );
}
