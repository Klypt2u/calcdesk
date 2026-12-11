import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { getConversation, requireMembership } from "@/lib/api/conversations";
import { requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const conversationId = requireUuid(id, "conversation");
    const membership = await requireMembership(conversationId, user.id);
    if (membership.role !== "owner" && membership.role !== "admin") {
      throw new ApiError(403, "Only group administrators can add members.", "forbidden");
    }
    const conversation = await getConversation(conversationId);
    if (conversation.type !== "group") {
      throw new ApiError(400, "Direct conversations have two members.", "invalid_input");
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    if (!Array.isArray(body.userIds) || body.userIds.length < 1 || body.userIds.length > 20) {
      throw new ApiError(400, "Select 1 to 20 users.", "invalid_input");
    }
    const userIds = [...new Set(body.userIds.map((value) => requireUuid(value, "user")))].filter(
      (value) => value !== user.id,
    );
    if (userIds.length === 0) throw new ApiError(400, "Select at least one user.", "invalid_input");

    const admin = getSupabaseAdminClient();
    const { data: existing } = await admin
      .from("conversation_members")
      .select("user_id")
      .eq("conversation_id", conversationId);
    const existingIds = new Set((existing ?? []).map((row) => row.user_id));
    const newIds = userIds.filter((value) => !existingIds.has(value));
    if (newIds.length === 0) return NextResponse.json({ ok: true });

    if ((existing?.length ?? 0) + newIds.length > 50) {
      throw new ApiError(400, "A group can contain up to 50 members.", "invalid_input");
    }

    for (const targetId of newIds) {
      const low = user.id < targetId ? user.id : targetId;
      const high = user.id < targetId ? targetId : user.id;
      const [{ data: friendship }, { data: block }] = await Promise.all([
        admin.from("friendships").select("id").eq("user_a", low).eq("user_b", high).maybeSingle(),
        admin
          .from("blocked_users")
          .select("blocker_id")
          .or(
            `and(blocker_id.eq.${user.id},blocked_id.eq.${targetId}),and(blocker_id.eq.${targetId},blocked_id.eq.${user.id})`,
          )
          .maybeSingle(),
      ]);
      if (!friendship) throw new ApiError(400, "Group members must be friends.", "not_friends");
      if (block) throw new ApiError(400, "A selected user is unavailable.", "blocked");
    }

    const { error } = await admin.from("conversation_members").insert(
      newIds.map((userId) => ({ conversation_id: conversationId, user_id: userId, role: "member" })),
    );
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const conversationId = requireUuid(id, "conversation");
    const membership = await requireMembership(conversationId, user.id);
    if (membership.role !== "owner" && membership.role !== "admin") {
      throw new ApiError(403, "Only group administrators can manage members.", "forbidden");
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const targetId = requireUuid(body.userId, "user");
    const action = body.action;
    if (targetId === user.id) throw new ApiError(400, "You cannot change your own role.", "invalid_input");
    if (!["remove", "promote", "demote"].includes(String(action))) {
      throw new ApiError(400, "Unknown member action.", "invalid_input");
    }

    const admin = getSupabaseAdminClient();
    const { data: target } = await admin
      .from("conversation_members")
      .select("user_id, role")
      .eq("conversation_id", conversationId)
      .eq("user_id", targetId)
      .maybeSingle();
    if (!target) throw new ApiError(404, "Member not found.", "not_found");
    if (target.role === "owner") throw new ApiError(403, "The group owner cannot be changed.", "forbidden");
    if (membership.role === "admin" && action !== "remove") {
      throw new ApiError(403, "Only the owner can change administrator roles.", "forbidden");
    }
    if (membership.role === "admin" && target.role === "admin") {
      throw new ApiError(403, "Administrators cannot remove other administrators.", "forbidden");
    }

    if (action === "remove") {
      const { error } = await admin
        .from("conversation_members")
        .delete()
        .eq("conversation_id", conversationId)
        .eq("user_id", targetId);
      if (error) throw error;
    } else {
      const { error } = await admin
        .from("conversation_members")
        .update({ role: action === "promote" ? "admin" : "member" })
        .eq("conversation_id", conversationId)
        .eq("user_id", targetId);
      if (error) throw error;
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
