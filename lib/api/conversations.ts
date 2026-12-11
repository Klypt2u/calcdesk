import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "./errors";
import type { ConversationMember } from "@/lib/types";

export async function getMembership(conversationId: string, userId: string) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("conversation_members")
    .select("conversation_id, user_id, role, pinned, muted, joined_at")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function requireMembership(conversationId: string, userId: string) {
  const membership = await getMembership(conversationId, userId);
  if (!membership) {
    throw new ApiError(403, "You do not have access to this conversation.", "forbidden");
  }
  return membership;
}

export async function getConversation(conversationId: string) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("conversations")
    .select("id, type, name, icon_url, created_by, created_at, updated_at")
    .eq("id", conversationId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(404, "Conversation not found.", "not_found");
  return data;
}

export async function getConversationMembers(conversationId: string): Promise<ConversationMember[]> {
  const admin = getSupabaseAdminClient();
  const { data: members, error } = await admin
    .from("conversation_members")
    .select("user_id, role, joined_at")
    .eq("conversation_id", conversationId)
    .order("joined_at", { ascending: true });
  if (error) throw error;
  const ids = (members ?? []).map((row) => row.user_id);
  if (ids.length === 0) return [];

  const [{ data: profiles, error: profileError }, { data: receipts, error: receiptError }] =
    await Promise.all([
      admin.from("profiles").select("id, username, display_name, avatar_url, last_seen_at").in("id", ids),
      admin
        .from("read_receipts")
        .select("user_id, last_read_at")
        .eq("conversation_id", conversationId),
    ]);
  if (profileError) throw profileError;
  if (receiptError) throw receiptError;

  const profileMap = new Map((profiles ?? []).map((row) => [row.id, row]));
  const receiptMap = new Map((receipts ?? []).map((row) => [row.user_id, row.last_read_at]));

  return (members ?? []).map((member) => {
    const profile = profileMap.get(member.user_id);
    return {
      userId: member.user_id,
      role: member.role,
      username: profile?.username ?? "unknown",
      displayName: profile?.display_name ?? "Unknown user",
      avatarUrl: profile?.avatar_url ?? null,
      lastReadAt: receiptMap.get(member.user_id) ?? null,
      lastSeenAt: profile?.last_seen_at ?? null,
    };
  });
}

export async function assertCanMessage(conversationId: string, userId: string) {
  const membership = await requireMembership(conversationId, userId);
  const conversation = await getConversation(conversationId);
  if (conversation.type === "direct") {
    const admin = getSupabaseAdminClient();
    const { data: members } = await admin
      .from("conversation_members")
      .select("user_id")
      .eq("conversation_id", conversationId)
      .neq("user_id", userId);
    const otherId = members?.[0]?.user_id;
    if (otherId) {
      const { data: block } = await admin
        .from("blocked_users")
        .select("blocker_id")
        .or(
          `and(blocker_id.eq.${userId},blocked_id.eq.${otherId}),and(blocker_id.eq.${otherId},blocked_id.eq.${userId})`,
        )
        .maybeSingle();
      if (block) throw new ApiError(403, "Messaging is unavailable in this conversation.", "blocked");
    }
  }
  return { membership, conversation };
}
