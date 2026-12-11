import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  WORKSPACE_COOKIE,
  createWorkspaceToken,
  workspaceCookieOptions,
} from "@/lib/workspace-cookie";

export const dynamic = "force-dynamic";

function validPin(value: unknown): string {
  if (typeof value !== "string" || !/^[0-9]{4,8}$/.test(value)) {
    throw new ApiError(400, "PIN must contain 4 to 8 digits.", "invalid_pin");
  }
  return value;
}

export async function POST(request: Request) {
  try {
    const { user, supabase } = await requireUser();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = body.action;
    const admin = getSupabaseAdminClient();

    if (action === "verify") {
      const pin = validPin(body.pin);
      const { data: allowed } = await admin.rpc("check_rate_limit", {
        p_key: `pin:${user.id}`,
        p_limit: 10,
        p_window_seconds: 300,
      });
      if (!allowed) {
        throw new ApiError(429, "Too many PIN attempts. Wait a few minutes.", "rate_limited");
      }

      const { data, error } = await supabase.rpc("verify_workspace_pin", { p_pin: pin });
      if (error) throw new ApiError(500, "PIN verification failed.", "pin_verify_failed");
      const result = (data ?? {}) as {
        ok?: boolean;
        locked?: boolean;
        retry_after?: number;
        remaining?: number;
        needs_setup?: boolean;
      };
      if (!result.ok) {
        const message = result.needs_setup
          ? "Create a workspace PIN first."
          : result.locked
            ? `Too many attempts. Try again in ${Math.ceil((result.retry_after ?? 300) / 60)} minutes.`
            : `Incorrect PIN. ${result.remaining ?? 0} attempts remain.`;
        return NextResponse.json(
          { error: message, code: result.locked ? "pin_locked" : "invalid_pin", ...result },
          { status: result.locked ? 429 : 401 },
        );
      }

      const response = NextResponse.json({ ok: true });
      response.cookies.set(
        WORKSPACE_COOKIE,
        createWorkspaceToken(user.id),
        workspaceCookieOptions(),
      );
      return response;
    }

    if (action === "set") {
      const pin = validPin(body.pin);
      const { data: hasPin } = await supabase.rpc("has_workspace_pin");

      if (hasPin) {
        const currentPin = validPin(body.currentPin);
        const { data: allowed } = await admin.rpc("check_rate_limit", {
          p_key: `pin-change:${user.id}`,
          p_limit: 5,
          p_window_seconds: 300,
        });
        if (!allowed) {
          throw new ApiError(429, "Too many PIN attempts. Wait a few minutes.", "rate_limited");
        }
        const { data, error } = await supabase.rpc("verify_workspace_pin", { p_pin: currentPin });
        if (error) throw new ApiError(500, "PIN verification failed.", "pin_verify_failed");
        if (!(data as { ok?: boolean } | null)?.ok) {
          throw new ApiError(401, "The current PIN is incorrect.", "invalid_pin");
        }
      }

      const { error } = await supabase.rpc("set_workspace_pin", { p_pin: pin });
      if (error) throw new ApiError(400, error.message, "pin_set_failed");

      const response = NextResponse.json({ ok: true });
      response.cookies.set(
        WORKSPACE_COOKIE,
        createWorkspaceToken(user.id),
        workspaceCookieOptions(),
      );
      return response;
    }

    throw new ApiError(400, "Unknown PIN action.", "invalid_action");
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE() {
  try {
    await requireUser();
    const cookieStore = await cookies();
    cookieStore.set(WORKSPACE_COOKIE, "", { ...workspaceCookieOptions(0), maxAge: 0 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
