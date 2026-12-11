import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { assertCanMessage, requireMembership } from "@/lib/api/conversations";
import { messageContent, parseLimit, requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Message, Reaction, ReplyPreview } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

type SenderRow = {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
};

type RawMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  reply_to_id: string | null;
  sender: SenderRow | SenderRow[] | null;
};

function senderOf(row: RawMessage): SenderRow | null {
  if (!row.sender) return null;
  return Array.isArray(row.sender) ? (row.sender[0] ?? null) : row.sender;
}

function mapMessage(
  row: RawMessage,
  reactions: Reaction[],
  replyTo: ReplyPreview | null,
): Message {
  const sender = senderOf(row);
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    senderName: sender?.display_name ?? "Unknown user",
    senderUsername: sender?.username ?? "unknown",
    senderAvatarUrl: sender?.avatar_url ?? null,
    content: row.content,
    createdAt: row.created_at,
    editedAt: row.edited_at,
    deletedAt: row.deleted_at,
    replyTo,
    reactions,
  };
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const conversationId = requireUuid(id, "conversation");
    await requireMembership(conversationId, user.id);

    const url = new URL(request.url);
    const before = url.searchParams.get("before");
    const limit = parseLimit(url.searchParams.get("limit"), 30, 60);
    const admin = getSupabaseAdminClient();

    let query = admin
      .from("messages")
      .select(
        "id, conversation_id, sender_id, content, created_at, edited_at, deleted_at, reply_to_id, sender:profiles!messages_sender_id_fkey(id, username, display_name, avatar_url)",
      )
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(limit + 1);
    if (before) {
      const parsed = new Date(before);
      if (Number.isNaN(parsed.getTime())) throw new ApiError(400, "Invalid pagination cursor.", "invalid_input");
      query = query.lt("created_at", parsed.toISOString());
    }

    const { data, error } = await query;
    if (error) throw error;
    const hasMore = (data ?? []).length > limit;
    const rows = ((data ?? []) as RawMessage[]).slice(0, limit).reverse();
    const messageIds = rows.map((row) => row.id);
    const replyIds = [...new Set(rows.map((row) => row.reply_to_id).filter((value): value is string => Boolean(value)))];

    const [{ data: reactionRows }, { data: replyRows }] = await Promise.all([
      messageIds.length
        ? admin
            .from("message_reactions")
            .select("message_id, user_id, reaction")
            .in("message_id", messageIds)
        : Promise.resolve({ data: [] }),
      replyIds.length
        ? admin
            .from("messages")
            .select(
              "id, content, sender_id, deleted_at, sender:profiles!messages_sender_id_fkey(username, display_name)",
            )
            .in("id", replyIds)
        : Promise.resolve({ data: [] }),
    ]);

    const reactionUserIds = [...new Set((reactionRows ?? []).map((row) => row.user_id))];
    const { data: reactionProfiles } = reactionUserIds.length
      ? await admin.from("profiles").select("id, username").in("id", reactionUserIds)
      : { data: [] };
    const usernameMap = new Map((reactionProfiles ?? []).map((row) => [row.id, row.username]));

    const reactionsByMessage = new Map<string, Reaction[]>();
    for (const row of reactionRows ?? []) {
      const list = reactionsByMessage.get(row.message_id) ?? [];
      list.push({
        reaction: row.reaction,
        userId: row.user_id,
        username: usernameMap.get(row.user_id) ?? "unknown",
      });
      reactionsByMessage.set(row.message_id, list);
    }

    const replyMap = new Map<string, ReplyPreview>();
    for (const row of (replyRows ?? []) as Array<{
      id: string;
      content: string;
      sender_id: string;
      deleted_at: string | null;
      sender: SenderRow | SenderRow[] | null;
    }>) {
      const sender = Array.isArray(row.sender) ? row.sender[0] : row.sender;
      replyMap.set(row.id, {
        id: row.id,
        content: row.deleted_at ? "Message deleted" : row.content,
        senderId: row.sender_id,
        senderName: sender?.display_name ?? "Unknown user",
        deleted: Boolean(row.deleted_at),
      });
    }

    return NextResponse.json({
      messages: rows.map((row) =>
        mapMessage(
          row,
          reactionsByMessage.get(row.id) ?? [],
          row.reply_to_id ? (replyMap.get(row.reply_to_id) ?? null) : null,
        ),
      ),
      hasMore,
      nextBefore: hasMore && rows.length > 0 ? rows[0].created_at : null,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const conversationId = requireUuid(id, "conversation");
    await assertCanMessage(conversationId, user.id);

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const content = messageContent(body.content);
    const replyToId = body.replyToId ? requireUuid(body.replyToId, "reply") : null;
    const admin = getSupabaseAdminClient();

    const { data: allowed } = await admin.rpc("check_rate_limit", {
      p_key: `message:${user.id}`,
      p_limit: 30,
      p_window_seconds: 60,
    });
    if (!allowed) throw new ApiError(429, "You are sending messages too quickly.", "rate_limited");

    if (replyToId) {
      const { data: reply } = await admin
        .from("messages")
        .select("id, conversation_id")
        .eq("id", replyToId)
        .maybeSingle();
      if (!reply || reply.conversation_id !== conversationId) {
        throw new ApiError(400, "The reply target is not in this conversation.", "invalid_input");
      }
    }

    const { data: inserted, error } = await admin
      .from("messages")
      .insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content,
        reply_to_id: replyToId,
      })
      .select("id, conversation_id, sender_id, content, created_at, edited_at, deleted_at, reply_to_id")
      .single();
    if (error) throw error;

    const [{ data: sender }, { data: reply }] = await Promise.all([
      admin.from("profiles").select("id, username, display_name, avatar_url").eq("id", user.id).single(),
      replyToId
        ? admin
            .from("messages")
            .select(
              "id, content, sender_id, deleted_at, sender:profiles!messages_sender_id_fkey(username, display_name)",
            )
            .eq("id", replyToId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const replySender = reply
      ? Array.isArray(reply.sender)
        ? reply.sender[0]
        : reply.sender
      : null;

    const message: Message = {
      id: inserted.id,
      conversationId: inserted.conversation_id,
      senderId: inserted.sender_id,
      senderName: sender?.display_name ?? "You",
      senderUsername: sender?.username ?? "you",
      senderAvatarUrl: sender?.avatar_url ?? null,
      content: inserted.content,
      createdAt: inserted.created_at,
      editedAt: inserted.edited_at,
      deletedAt: inserted.deleted_at,
      replyTo: reply
        ? {
            id: reply.id,
            content: reply.deleted_at ? "Message deleted" : reply.content,
            senderId: reply.sender_id,
            senderName: replySender?.display_name ?? "Unknown user",
            deleted: Boolean(reply.deleted_at),
          }
        : null,
      reactions: [],
    };

    return NextResponse.json({ message });
  } catch (error) {
    return errorResponse(error);
  }
}
