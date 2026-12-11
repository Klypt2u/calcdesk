import type {
  ConversationMember,
  ConversationSummary,
  FriendSummary,
  Preferences,
  Profile,
} from "@/lib/types";

export function mapProfile(row: Record<string, unknown>): Profile {
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    avatarUrl: (row.avatar_url as string | null) ?? null,
    bio: String(row.bio ?? ""),
    lastSeenAt: (row.last_seen_at as string | null) ?? null,
  };
}

export function mapFriend(row: Record<string, unknown>): FriendSummary {
  return {
    id: String(row.id),
    username: String(row.username),
    displayName: String(row.display_name),
    avatarUrl: (row.avatar_url as string | null) ?? null,
    bio: String(row.bio ?? ""),
    lastSeenAt: (row.last_seen_at as string | null) ?? null,
  };
}

export function mapPreferences(row: Record<string, unknown> | null): Preferences {
  return {
    theme: row?.theme === "dark" ? "dark" : "light",
    angleMode: row?.angle_mode === "rad" ? "rad" : "deg",
    notificationsEnabled: row?.notifications_enabled !== false,
    notificationSound: row?.notification_sound === true,
    onlineVisibility:
      row?.online_visibility === "contacts" || row?.online_visibility === "nobody"
        ? row.online_visibility
        : "everyone",
    allowContactRequests: row?.allow_contact_requests !== false,
    messagePreviews: row?.message_previews === true,
    workspaceAutoLockMinutes:
      typeof row?.workspace_auto_lock_minutes === "number"
        ? Math.min(Math.max(row.workspace_auto_lock_minutes, 1), 60)
        : 5,
  };
}

export function mapConversation(row: Record<string, unknown>): ConversationSummary {
  const members = Array.isArray(row.members) ? (row.members as ConversationMember[]) : [];
  return {
    id: String(row.id),
    type: row.type === "group" ? "group" : "direct",
    name: (row.name as string | null) ?? null,
    iconUrl: (row.icon_url as string | null) ?? null,
    createdBy: String(row.created_by),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    role: row.role === "owner" || row.role === "admin" ? row.role : "member",
    pinned: row.pinned === true,
    muted: row.muted === true,
    lastReadAt: (row.last_read_at as string | null) ?? null,
    lastMessage: (row.last_message as string | null) ?? null,
    lastMessageAt: (row.last_message_at as string | null) ?? null,
    lastMessageSenderId: (row.last_message_sender_id as string | null) ?? null,
    lastMessageDeleted: row.last_message_deleted === true,
    unreadCount: Number(row.unread_count ?? 0),
    members,
  };
}
