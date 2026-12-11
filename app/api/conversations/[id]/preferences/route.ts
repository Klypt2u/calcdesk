import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { requireMembership } from "@/lib/api/conversations";
import { requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const conversationId = requireUuid(id, "conversation");
    await requireMembership(conversationId, user.id);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const update: Record<string, unknown> = {};
    if (body.pinned !== undefined) update.pinned = Boolean(body.pinned);
    if (body.muted !== undefined) update.muted = Boolean(body.muted);
    if (Object.keys(update).length === 0) {
      throw new ApiError(400, "No preference was provided.", "invalid_input");
    }
    const admin = getSupabaseAdminClient();
    const { error } = await admin
      .from("conversation_members")
      .update(update)
      .eq("conversation_id", conversationId)
      .eq("user_id", user.id);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
