import { NextResponse } from "next/server";
import { getPreferencesRow, getProfileRow, requireWorkspace } from "@/lib/api/auth";
import { ApiError, errorResponse } from "@/lib/api/errors";
import { mapPreferences, mapProfile } from "@/lib/api/mappers";
import { optionalText } from "@/lib/api/validation";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { user } = await requireWorkspace();
    const [profile, preferences] = await Promise.all([
      getProfileRow(user.id),
      getPreferencesRow(user.id),
    ]);
    return NextResponse.json({
      profile: mapProfile(profile),
      preferences: mapPreferences(preferences),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireWorkspace();
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const admin = getSupabaseAdminClient();
    const profileUpdate: Record<string, unknown> = {};

    if (body.displayName !== undefined) {
      const displayName = optionalText(body.displayName, 60, "Display name");
      if (!displayName) throw new ApiError(400, "Display name is required.", "invalid_input");
      profileUpdate.display_name = displayName;
    }
    if (body.bio !== undefined) {
      profileUpdate.bio = optionalText(body.bio, 280, "Bio");
    }
    if (body.avatarUrl !== undefined) {
      if (body.avatarUrl === null || body.avatarUrl === "") {
        profileUpdate.avatar_url = null;
      } else {
        if (typeof body.avatarUrl !== "string" || body.avatarUrl.length > 2048) {
          throw new ApiError(400, "Invalid avatar URL.", "invalid_input");
        }
        let parsed: URL;
        try {
          parsed = new URL(body.avatarUrl);
        } catch {
          throw new ApiError(400, "Invalid avatar URL.", "invalid_input");
        }
        if (parsed.protocol !== "https:") {
          throw new ApiError(400, "Avatar URL must use HTTPS.", "invalid_input");
        }
        profileUpdate.avatar_url = parsed.toString();
      }
    }

    if (Object.keys(profileUpdate).length > 0) {
      const { error } = await admin.from("profiles").update(profileUpdate).eq("id", user.id);
      if (error) throw new ApiError(500, "Could not update the profile.", "profile_update_failed");
    }

    const preferenceUpdate: Record<string, unknown> = {};
    if (body.theme !== undefined) {
      if (body.theme !== "light" && body.theme !== "dark") {
        throw new ApiError(400, "Invalid theme.", "invalid_input");
      }
      preferenceUpdate.theme = body.theme;
    }
    if (body.angleMode !== undefined) {
      if (body.angleMode !== "deg" && body.angleMode !== "rad") {
        throw new ApiError(400, "Invalid angle mode.", "invalid_input");
      }
      preferenceUpdate.angle_mode = body.angleMode;
    }
    if (body.notificationsEnabled !== undefined) {
      preferenceUpdate.notifications_enabled = Boolean(body.notificationsEnabled);
    }
    if (body.notificationSound !== undefined) {
      preferenceUpdate.notification_sound = Boolean(body.notificationSound);
    }
    if (body.onlineVisibility !== undefined) {
      if (!["everyone", "contacts", "nobody"].includes(String(body.onlineVisibility))) {
        throw new ApiError(400, "Invalid online visibility setting.", "invalid_input");
      }
      preferenceUpdate.online_visibility = body.onlineVisibility;
    }
    if (body.allowContactRequests !== undefined) {
      preferenceUpdate.allow_contact_requests = Boolean(body.allowContactRequests);
    }
    if (body.messagePreviews !== undefined) {
      preferenceUpdate.message_previews = Boolean(body.messagePreviews);
    }
    if (body.workspaceAutoLockMinutes !== undefined) {
      const minutes = Number(body.workspaceAutoLockMinutes);
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 60) {
        throw new ApiError(400, "Auto-lock must be between 1 and 60 minutes.", "invalid_input");
      }
      preferenceUpdate.workspace_auto_lock_minutes = minutes;
    }

    if (Object.keys(preferenceUpdate).length > 0) {
      const { error } = await admin
        .from("user_preferences")
        .update(preferenceUpdate)
        .eq("user_id", user.id);
      if (error) throw new ApiError(500, "Could not update preferences.", "preferences_update_failed");
    }

    const [profile, preferences] = await Promise.all([
      getProfileRow(user.id),
      getPreferencesRow(user.id),
    ]);
    return NextResponse.json({
      profile: mapProfile(profile),
      preferences: mapPreferences(preferences),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
