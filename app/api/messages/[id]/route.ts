import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { requireMembership } from "@/lib/api/conversations";
import { messageContent, requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

async function loadMessage(messageId: string) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("messages")
    .select("id, conversation_id, sender_id, content, created_at, edited_at, deleted_at")
    .eq("id", messageId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError(404, "Message not found.", "not_found");
  return data;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const messageId = requireUuid(id, "message");
    const message = await loadMessage(messageId);
    await requireMembership(message.conversation_id, user.id);
    if (message.sender_id !== user.id) {
      throw new ApiError(403, "You can only edit your own messages.", "forbidden");
    }
    if (message.deleted_at) throw new ApiError(400, "This message was deleted.", "invalid_input");

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const content = messageContent(body.content);
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from("messages")
      .update({ content, edited_at: new Date().toISOString() })
      .eq("id", messageId)
      .select("id, content, edited_at")
      .single();
    if (error) throw error;
    return NextResponse.json({ message: data });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const messageId = requireUuid(id, "message");
    const message = await loadMessage(messageId);
    const membership = await requireMembership(message.conversation_id, user.id);
    const canDelete =
      message.sender_id === user.id || membership.role === "owner" || membership.role === "admin";
    if (!canDelete) throw new ApiError(403, "You cannot delete this message.", "forbidden");

    const admin = getSupabaseAdminClient();
    const { error } = await admin
      .from("messages")
      .update({ content: "", deleted_at: new Date().toISOString(), reply_to_id: null })
      .eq("id", messageId);
    if (error) throw error;
    await admin.from("message_reactions").delete().eq("message_id", messageId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
