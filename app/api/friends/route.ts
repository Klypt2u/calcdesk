import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { mapFriend } from "@/lib/api/mappers";
import { requireUuid } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function profilesByIds(ids: string[]) {
  if (ids.length === 0) return new Map<string, Record<string, unknown>>();
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("id, username, display_name, avatar_url, bio, last_seen_at")
    .in("id", ids);
  if (error) throw error;
  return new Map((data ?? []).map((row) => [row.id, row]));
}

export async function GET() {
  try {
    const { user } = await requireWorkspace();
    const admin = getSupabaseAdminClient();
    const [{ data: friendships, error: friendError }, { data: requests, error: requestError }] =
      await Promise.all([
        admin.from("friendships").select("user_a, user_b, created_at").or(`user_a.eq.${user.id},user_b.eq.${user.id}`),
        admin
          .from("friend_requests")
          .select("id, sender_id, receiver_id, status, created_at")
          .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
          .eq("status", "pending")
          .order("created_at", { ascending: false }),
      ]);
    if (friendError) throw friendError;
    if (requestError) throw requestError;

    const friendIds = (friendships ?? []).map((row) => (row.user_a === user.id ? row.user_b : row.user_a));
    const requestUserIds = (requests ?? []).map((row) =>
      row.sender_id === user.id ? row.receiver_id : row.sender_id,
    );
    const profiles = await profilesByIds([...new Set([...friendIds, ...requestUserIds])]);

    return NextResponse.json({
      friends: friendIds
        .map((id) => profiles.get(id))
        .filter(Boolean)
        .map((row) => mapFriend(row as Record<string, unknown>)),
      incoming: (requests ?? [])
        .filter((row) => row.receiver_id === user.id)
        .map((row) => ({
          id: row.id,
          createdAt: row.created_at,
          user: mapFriend(profiles.get(row.sender_id) as Record<string, unknown>),
        })),
      outgoing: (requests ?? [])
        .filter((row) => row.sender_id === user.id)
        .map((row) => ({
          id: row.id,
          createdAt: row.created_at,
          user: mapFriend(profiles.get(row.receiver_id) as Record<string, unknown>),
        })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireWorkspace();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = body.action;
    const admin = getSupabaseAdminClient();

    if (action === "request") {
      const targetId = requireUuid(body.userId, "user");
      if (targetId === user.id) throw new ApiError(400, "You cannot add yourself.", "invalid_input");

      const { data: allowed } = await admin.rpc("check_rate_limit", {
        p_key: `friend-request:${user.id}`,
        p_limit: 20,
        p_window_seconds: 3600,
      });
      if (!allowed) throw new ApiError(429, "Too many requests. Try again later.", "rate_limited");

      const [{ data: target }, { data: targetPrefs }, { data: block }, { data: friendship }] =
        await Promise.all([
          admin.from("profiles").select("id").eq("id", targetId).maybeSingle(),
          admin
            .from("user_preferences")
            .select("allow_contact_requests")
            .eq("user_id", targetId)
            .maybeSingle(),
          admin
            .from("blocked_users")
            .select("blocker_id")
            .or(
              `and(blocker_id.eq.${user.id},blocked_id.eq.${targetId}),and(blocker_id.eq.${targetId},blocked_id.eq.${user.id})`,
            )
            .maybeSingle(),
          admin
            .from("friendships")
            .select("id")
            .eq("user_a", user.id < targetId ? user.id : targetId)
            .eq("user_b", user.id < targetId ? targetId : user.id)
            .maybeSingle(),
        ]);

      if (!target) throw new ApiError(404, "User not found.", "not_found");
      if (block) throw new ApiError(403, "This user is unavailable.", "blocked");
      if (friendship) throw new ApiError(409, "You are already friends.", "already_friends");
      if (targetPrefs?.allow_contact_requests === false) {
        throw new ApiError(403, "This user does not accept new contact requests.", "contact_disabled");
      }

      const { error } = await admin.from("friend_requests").insert({
        sender_id: user.id,
        receiver_id: targetId,
      });
      if (error) {
        if (error.code === "23505") {
          throw new ApiError(409, "A friend request already exists.", "request_exists");
        }
        throw error;
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "accept") {
      const requestId = requireUuid(body.requestId, "request");
      const { error } = await admin.rpc("accept_friend_request", {
        p_request_id: requestId,
        p_user: user.id,
      });
      if (error) throw new ApiError(400, error.message, "request_accept_failed");
      return NextResponse.json({ ok: true });
    }

    if (action === "decline" || action === "cancel") {
      const requestId = requireUuid(body.requestId, "request");
      const column = action === "decline" ? "receiver_id" : "sender_id";
      const { error } = await admin
        .from("friend_requests")
        .update({ status: action === "decline" ? "declined" : "cancelled", responded_at: new Date().toISOString() })
        .eq("id", requestId)
        .eq(column, user.id)
        .eq("status", "pending");
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    if (action === "remove") {
      const friendId = requireUuid(body.userId, "user");
      const low = user.id < friendId ? user.id : friendId;
      const high = user.id < friendId ? friendId : user.id;
      const { error } = await admin
        .from("friendships")
        .delete()
        .eq("user_a", low)
        .eq("user_b", high);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }

    throw new ApiError(400, "Unknown friend action.", "invalid_action");
  } catch (error) {
    return errorResponse(error);
  }
}
