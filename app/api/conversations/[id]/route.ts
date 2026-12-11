import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import {
  getConversation,
  getConversationMembers,
  requireMembership,
} from "@/lib/api/conversations";
import { requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const conversationId = requireUuid(id, "conversation");
    const membership = await requireMembership(conversationId, user.id);
    const [conversation, members] = await Promise.all([
      getConversation(conversationId),
      getConversationMembers(conversationId),
    ]);
    return NextResponse.json({
      conversation: {
        id: conversation.id,
        type: conversation.type,
        name: conversation.name,
        iconUrl: conversation.icon_url,
        createdBy: conversation.created_by,
        createdAt: conversation.created_at,
        updatedAt: conversation.updated_at,
      },
      members,
      me: {
        role: membership.role,
        pinned: membership.pinned,
        muted: membership.muted,
      },
    });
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
      throw new ApiError(403, "Only group administrators can change this.", "forbidden");
    }
    const conversation = await getConversation(conversationId);
    if (conversation.type !== "group") {
      throw new ApiError(400, "Direct conversations cannot be renamed.", "invalid_input");
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const update: Record<string, unknown> = {};
    if (body.name !== undefined) {
      if (typeof body.name !== "string" || body.name.trim().length < 1 || body.name.trim().length > 60) {
        throw new ApiError(400, "Group name must contain 1 to 60 characters.", "invalid_input");
      }
      update.name = body.name.trim();
    }
    if (body.iconUrl !== undefined) {
      if (body.iconUrl === null || body.iconUrl === "") {
        update.icon_url = null;
      } else {
        if (typeof body.iconUrl !== "string" || body.iconUrl.length > 2048) {
          throw new ApiError(400, "Invalid group icon URL.", "invalid_input");
        }
        let parsed: URL;
        try {
          parsed = new URL(body.iconUrl);
        } catch {
          throw new ApiError(400, "Invalid group icon URL.", "invalid_input");
        }
        if (parsed.protocol !== "https:") {
          throw new ApiError(400, "Group icon URL must use HTTPS.", "invalid_input");
        }
        update.icon_url = parsed.toString();
      }
    }
    if (Object.keys(update).length === 0) {
      throw new ApiError(400, "No changes were provided.", "invalid_input");
    }

    const admin = getSupabaseAdminClient();
    const { error } = await admin.from("conversations").update(update).eq("id", conversationId);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { user } = await requireWorkspace();
    const { id } = await context.params;
    const conversationId = requireUuid(id, "conversation");
    const membership = await requireMembership(conversationId, user.id);
    const conversation = await getConversation(conversationId);
    const mode = new URL(request.url).searchParams.get("mode") ?? "leave";
    const admin = getSupabaseAdminClient();

    if (mode === "delete") {
      if (conversation.type !== "group" || membership.role !== "owner") {
        throw new ApiError(403, "Only the group owner can delete this group.", "forbidden");
      }
      const { error } = await admin.from("conversations").delete().eq("id", conversationId);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    if (conversation.type === "direct") {
      const { error } = await admin.from("conversations").delete().eq("id", conversationId);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    const { error } = await admin
      .from("conversation_members")
      .delete()
      .eq("conversation_id", conversationId)
      .eq("user_id", user.id);
    if (error) throw error;

    const { data: remaining } = await admin
      .from("conversation_members")
      .select("user_id, role, joined_at")
      .eq("conversation_id", conversationId)
      .order("joined_at", { ascending: true });

    if (!remaining || remaining.length === 0) {
      await admin.from("conversations").delete().eq("id", conversationId);
      return NextResponse.json({ ok: true });
    }

    if (membership.role === "owner") {
      const nextOwner = remaining.find((row) => row.role === "admin") ?? remaining[0];
      await admin
        .from("conversation_members")
        .update({ role: "owner" })
        .eq("conversation_id", conversationId)
        .eq("user_id", nextOwner.user_id);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
