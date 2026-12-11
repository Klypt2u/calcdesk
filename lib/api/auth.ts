import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { ApiError } from "./errors";
import { WORKSPACE_COOKIE, verifyWorkspaceToken } from "@/lib/workspace-cookie";

export async function getSessionUser(): Promise<{
  user: User | null;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
}> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) return { user: null, supabase };
  return { user, supabase };
}

export async function requireUser(): Promise<{
  user: User;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
}> {
  const { user, supabase } = await getSessionUser();
  if (!user) throw new ApiError(401, "Sign in to continue.", "not_authenticated");
  return { user, supabase };
}

export async function requireWorkspace(): Promise<{
  user: User;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
}> {
  const session = await requireUser();
  const cookieStore = await cookies();
  const token = cookieStore.get(WORKSPACE_COOKIE)?.value;
  if (!verifyWorkspaceToken(token, session.user.id)) {
    throw new ApiError(423, "Unlock the workspace with your PIN.", "workspace_locked");
  }
  return session;
}

export async function getProfileRow(userId: string) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("id, username, display_name, avatar_url, bio, last_seen_at, created_at, updated_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new ApiError(500, "Could not load the profile.", "profile_load_failed");
  if (!data) throw new ApiError(404, "Profile not found.", "profile_not_found");
  return data;
}

export async function getPreferencesRow(userId: string) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("user_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new ApiError(500, "Could not load preferences.", "preferences_load_failed");
  return data;
}
