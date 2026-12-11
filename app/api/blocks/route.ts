import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { mapFriend } from "@/lib/api/mappers";
import { requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user } = await requireWorkspace();
    const admin = getSupabaseAdminClient();
    const { data: blocks, error } = await admin
      .from("blocked_users")
      .select("blocked_id, created_at")
      .eq("blocker_id", user.id)
      .order("created_at", { ascending: false });
    if (error) throw error;
    const ids = (blocks ?? []).map((row) => row.blocked_id);
    if (ids.length === 0) return NextResponse.json({ blocked: [] });
    const { data: profiles, error: profileError } = await admin
      .from("profiles")
      .select("id, username, display_name, avatar_url, bio, last_seen_at")
      .in("id", ids);
    if (profileError) throw profileError;
    const byId = new Map((profiles ?? []).map((row) => [row.id, row]));
    return NextResponse.json({
      blocked: (blocks ?? [])
        .map((row) => byId.get(row.blocked_id))
        .filter(Boolean)
        .map((row) => mapFriend(row as Record<string, unknown>)),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireWorkspace();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const targetId = requireUuid(body.userId, "user");
    if (targetId === user.id) throw new ApiError(400, "You cannot block yourself.", "invalid_input");

    const admin = getSupabaseAdminClient();
    const { data: allowed } = await admin.rpc("check_rate_limit", {
      p_key: `block:${user.id}`,
      p_limit: 30,
      p_window_seconds: 3600,
    });
    if (!allowed) throw new ApiError(429, "Too many requests. Try again later.", "rate_limited");

    const { error } = await admin
      .from("blocked_users")
      .upsert({ blocker_id: user.id, blocked_id: targetId }, { onConflict: "blocker_id,blocked_id" });
    if (error) throw error;

    const low = user.id < targetId ? user.id : targetId;
    const high = user.id < targetId ? targetId : user.id;
    await admin.from("friendships").delete().eq("user_a", low).eq("user_b", high);
    await admin
      .from("friend_requests")
      .update({ status: "cancelled", responded_at: new Date().toISOString() })
      .eq("status", "pending")
      .or(
        `and(sender_id.eq.${user.id},receiver_id.eq.${targetId}),and(sender_id.eq.${targetId},receiver_id.eq.${user.id})`,
      );

    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const { user } = await requireWorkspace();
    const targetId = requireUuid(new URL(request.url).searchParams.get("userId"), "user");
    const admin = getSupabaseAdminClient();
    const { error } = await admin
      .from("blocked_users")
      .delete()
      .eq("blocker_id", user.id)
      .eq("blocked_id", targetId);
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
