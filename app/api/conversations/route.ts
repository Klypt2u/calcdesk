import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { mapConversation } from "@/lib/api/mappers";
import { requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user } = await requireWorkspace();
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin.rpc("list_conversations_for_user", { p_user: user.id });
    if (error) throw error;
    await admin.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", user.id);
    return NextResponse.json({
      conversations: (data ?? []).map((row: Record<string, unknown>) => mapConversation(row)),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireWorkspace();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const admin = getSupabaseAdminClient();
    const { data: allowed } = await admin.rpc("check_rate_limit", {
      p_key: `conversation:${user.id}`,
      p_limit: 20,
      p_window_seconds: 3600,
    });
    if (!allowed) throw new ApiError(429, "Too many new conversations. Try again later.", "rate_limited");

    if (body.type === "direct") {
      const otherId = requireUuid(body.userId, "user");
      const { data, error } = await admin.rpc("create_direct_conversation", {
        p_user: user.id,
        p_other: otherId,
      });
      if (error) throw new ApiError(400, error.message, "conversation_create_failed");
      return NextResponse.json({ id: data });
    }

    if (body.type === "group") {
      if (typeof body.name !== "string" || body.name.trim().length < 1 || body.name.trim().length > 60) {
        throw new ApiError(400, "Group name must contain 1 to 60 characters.", "invalid_input");
      }
      if (!Array.isArray(body.memberIds) || body.memberIds.length < 1 || body.memberIds.length > 49) {
        throw new ApiError(400, "Select 1 to 49 group members.", "invalid_input");
      }
      const memberIds = [...new Set(body.memberIds.map((id) => requireUuid(id, "member")))].filter(
        (id) => id !== user.id,
      );
      if (memberIds.length === 0) throw new ApiError(400, "Select at least one member.", "invalid_input");
      const { data, error } = await admin.rpc("create_group_conversation", {
        p_user: user.id,
        p_name: body.name.trim(),
        p_member_ids: memberIds,
      });
      if (error) throw new ApiError(400, error.message, "conversation_create_failed");
      return NextResponse.json({ id: data });
    }

    throw new ApiError(400, "Choose a direct or group conversation.", "invalid_input");
  } catch (error) {
    return errorResponse(error);
  }
}
