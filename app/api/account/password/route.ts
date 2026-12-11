import { NextResponse } from "next/server";
import { requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { user, supabase } = await requireWorkspace();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";

    if (!currentPassword) throw new ApiError(400, "Enter your current password.", "invalid_input");
    if (newPassword.length < 10 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      throw new ApiError(
        400,
        "Use at least 10 characters with a letter and a number.",
        "weak_password",
      );
    }
    if (!user.email) throw new ApiError(400, "This account has no email address.", "invalid_account");

    const admin = getSupabaseAdminClient();
    const { data: allowed } = await admin.rpc("check_rate_limit", {
      p_key: `password:${user.id}`,
      p_limit: 5,
      p_window_seconds: 900,
    });
    if (!allowed) throw new ApiError(429, "Too many attempts. Try again later.", "rate_limited");

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });
    if (signInError) throw new ApiError(401, "The current password is incorrect.", "invalid_password");

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new ApiError(400, error.message, "password_update_failed");

    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
