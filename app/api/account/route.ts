import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { WORKSPACE_COOKIE, workspaceCookieOptions } from "@/lib/workspace-cookie";

export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  try {
    const { user, supabase } = await requireWorkspace();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const password = typeof body.password === "string" ? body.password : "";
    const confirmation = typeof body.confirmation === "string" ? body.confirmation : "";

    if (confirmation !== "DELETE") {
      throw new ApiError(400, "Type DELETE to confirm account deletion.", "confirmation_required");
    }
    if (!password) throw new ApiError(400, "Enter your password.", "invalid_input");
    if (!user.email) throw new ApiError(400, "This account has no email address.", "invalid_account");

    const admin = getSupabaseAdminClient();
    const { data: allowed } = await admin.rpc("check_rate_limit", {
      p_key: `delete-account:${user.id}`,
      p_limit: 3,
      p_window_seconds: 3600,
    });
    if (!allowed) throw new ApiError(429, "Too many attempts. Try again later.", "rate_limited");

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password,
    });
    if (signInError) throw new ApiError(401, "The password is incorrect.", "invalid_password");

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new ApiError(500, "Could not delete the account.", "account_delete_failed");

    await supabase.auth.signOut().catch(() => undefined);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(WORKSPACE_COOKIE, "", { ...workspaceCookieOptions(0), maxAge: 0 });
    return response;
  } catch (error) {
    return errorResponse(error);
  }
}
