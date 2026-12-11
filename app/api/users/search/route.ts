import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { errorResponse } from "@/lib/api/errors";
import { mapFriend } from "@/lib/api/mappers";
import { sanitizeSearchTerm } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { user } = await requireWorkspace();
    const term = sanitizeSearchTerm(new URL(request.url).searchParams.get("q"));
    if (term.length < 2) return NextResponse.json({ users: [] });

    const admin = getSupabaseAdminClient();
    const { data: blocks } = await admin
      .from("blocked_users")
      .select("blocker_id, blocked_id")
      .or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`);
    const excluded = new Set<string>();
    for (const block of blocks ?? []) {
      if (block.blocker_id === user.id) excluded.add(block.blocked_id);
      if (block.blocked_id === user.id) excluded.add(block.blocker_id);
    }

    const { data, error } = await admin
      .from("profiles")
      .select("id, username, display_name, avatar_url, bio, last_seen_at")
      .neq("id", user.id)
      .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
      .order("username", { ascending: true })
      .limit(20);
    if (error) throw error;

    return NextResponse.json({
      users: (data ?? []).filter((row) => !excluded.has(row.id)).map(mapFriend),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
