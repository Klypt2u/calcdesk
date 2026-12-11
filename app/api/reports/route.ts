import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { optionalText, requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const REASONS = new Set(["spam", "harassment", "hate", "impersonation", "other"]);

export async function POST(request: Request) {
  try {
    const { user } = await requireWorkspace();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const reportedUserId = requireUuid(body.reportedUserId, "user");
    const reason = String(body.reason ?? "");
    if (!REASONS.has(reason)) throw new ApiError(400, "Select a report reason.", "invalid_input");
    if (reportedUserId === user.id) throw new ApiError(400, "You cannot report yourself.", "invalid_input");
    const details = optionalText(body.details, 1000, "Details");
    const messageId = body.messageId ? requireUuid(body.messageId, "message") : null;

    const admin = getSupabaseAdminClient();
    const { data: allowed } = await admin.rpc("check_rate_limit", {
      p_key: `report:${user.id}`,
      p_limit: 10,
      p_window_seconds: 3600,
    });
    if (!allowed) throw new ApiError(429, "Too many reports. Try again later.", "rate_limited");

    if (messageId) {
      const { data: message } = await admin
        .from("messages")
        .select("id, conversation_id, sender_id")
        .eq("id", messageId)
        .maybeSingle();
      if (!message) throw new ApiError(404, "Message not found.", "not_found");
      const { data: member } = await admin
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", message.conversation_id)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!member) throw new ApiError(403, "You cannot report this message.", "forbidden");
    }

    const { error } = await admin.from("user_reports").insert({
      reporter_id: user.id,
      reported_user_id: reportedUserId,
      message_id: messageId,
      reason,
      details,
    });
    if (error) throw error;

    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
