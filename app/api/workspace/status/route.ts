import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSessionUser, getProfileRow, getPreferencesRow } from "@/lib/api/auth";
import { errorResponse } from "@/lib/api/errors";
import { mapPreferences, mapProfile } from "@/lib/api/mappers";
import { WORKSPACE_COOKIE, verifyWorkspaceToken } from "@/lib/workspace-cookie";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user, supabase } = await getSessionUser();
    if (!user) {
      return NextResponse.json({ authenticated: false, hasPin: false, unlocked: false });
    }

    const [profileRow, preferencesRow] = await Promise.all([
      getProfileRow(user.id),
      getPreferencesRow(user.id),
    ]);
    const { data: hasPin } = await supabase.rpc("has_workspace_pin");
    const cookieStore = await cookies();
    const unlocked = verifyWorkspaceToken(cookieStore.get(WORKSPACE_COOKIE)?.value, user.id);

    const admin = getSupabaseAdminClient();
    await admin.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", user.id);

    return NextResponse.json({
      authenticated: true,
      hasPin: Boolean(hasPin),
      unlocked,
      profile: mapProfile(profileRow),
      preferences: mapPreferences(preferencesRow),
      email: user.email ?? "",
      emailVerified: Boolean(user.email_confirmed_at || user.confirmed_at),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
