import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { requireMembership } from "@/lib/api/conversations";
import { requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };
const REACTIONS = new Set(["like", "agree", "question", "important"]);

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const messageId = requireUuid(id, "message");
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const reaction = String(body.reaction ?? "");
    if (!REACTIONS.has(reaction)) {
      throw new ApiError(400, "Unknown reaction.", "invalid_input");
    }

    const admin = getSupabaseAdminClient();
    const { data: message } = await admin
      .from("messages")
      .select("id, conversation_id, deleted_at")
      .eq("id", messageId)
      .maybeSingle();
    if (!message) throw new ApiError(404, "Message not found.", "not_found");
    await requireMembership(message.conversation_id, user.id);
    if (message.deleted_at) throw new ApiError(400, "This message was deleted.", "invalid_input");

    const { data: existing } = await admin
      .from("message_reactions")
      .select("message_id")
      .eq("message_id", messageId)
      .eq("user_id", user.id)
      .eq("reaction", reaction)
      .maybeSingle();

    if (existing) {
      const { error } = await admin
        .from("message_reactions")
        .delete()
        .eq("message_id", messageId)
        .eq("user_id", user.id)
        .eq("reaction", reaction);
      if (error) throw error;
      return NextResponse.json({ active: false });
    }

    const { error } = await admin.from("message_reactions").insert({
      message_id: messageId,
      user_id: user.id,
      reaction,
    });
    if (error) throw error;
    return NextResponse.json({ active: true });
  } catch (error) {
    return errorResponse(error);
  }
}
