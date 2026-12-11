import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { requireMembership } from "@/lib/api/conversations";
import { requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const conversationId = requireUuid(id, "conversation");
    await requireMembership(conversationId, user.id);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const messageId = body.messageId ? requireUuid(body.messageId, "message") : null;

    const admin = getSupabaseAdminClient();
    if (messageId) {
      const { data: message } = await admin
        .from("messages")
        .select("id, conversation_id")
        .eq("id", messageId)
        .maybeSingle();
      if (!message || message.conversation_id !== conversationId) {
        throw new ApiError(400, "Invalid read receipt target.", "invalid_input");
      }
    }

    const { error } = await admin.from("read_receipts").upsert(
      {
        conversation_id: conversationId,
        user_id: user.id,
        last_read_message_id: messageId,
        last_read_at: new Date().toISOString(),
      },
      { onConflict: "conversation_id,user_id" },
    );
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
