"use client";

import { useEffect, useRef, useState } from "react";
import {
  Ban,
  Bell,
  Camera,
  Loader2,
  LogOut,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import type { FriendSummary, Preferences, Profile } from "@/lib/types";
import { apiRequest, WorkspaceApiError } from "@/lib/workspace-api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import Field from "@/components/auth/Field";
import Avatar from "./Avatar";
import Modal from "./Modal";

type WorkspaceSettingsDialogProps = {
  profile: Profile;
  preferences: Preferences;
  email: string;
  onClose: () => void;
  onUpdated: (profile: Profile, preferences: Preferences) => void;
  onSignOut: () => void;
};

type Tab = "profile" | "privacy" | "account";

export default function WorkspaceSettingsDialog({
  profile,
  preferences,
  email,
  onClose,
  onUpdated,
  onSignOut,
}: WorkspaceSettingsDialogProps) {
  const [tab, setTab] = useState<Tab>("profile");
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [prefs, setPrefs] = useState<Preferences>(preferences);
  const [saving, setSaving] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [blocked, setBlocked] = useState<FriendSummary[]>([]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [notificationPermission, setNotificationPermission] = useState("default");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (tab !== "account") return;
    apiRequest<{ blocked: FriendSummary[] }>("/api/blocks")
      .then((data) => setBlocked(data.blocked))
      .catch(() => setBlocked([]));
  }, [tab]);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);

  const flash = (message: string, isError = false) => {
    setError(isError ? message : "");
    setNotice(isError ? "" : message);
  };

  const saveProfile = async () => {
    setSaving("profile");
    setError("");
    setNotice("");
    try {
      const data = await apiRequest<{ profile: Profile; preferences: Preferences }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ displayName, bio, avatarUrl }),
      });
      onUpdated(data.profile, data.preferences);
      flash("Profile saved.");
    } catch (caught) {
      flash(caught instanceof WorkspaceApiError ? caught.message : "Could not save the profile.", true);
    } finally {
      setSaving("");
    }
  };

  const savePreferences = async () => {
    setSaving("preferences");
    setError("");
    setNotice("");
    try {
      const data = await apiRequest<{ profile: Profile; preferences: Preferences }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(prefs),
      });
      onUpdated(data.profile, data.preferences);
      flash("Preferences saved.");
    } catch (caught) {
      flash(caught instanceof WorkspaceApiError ? caught.message : "Could not save preferences.", true);
    } finally {
      setSaving("");
    }
  };

  const uploadAvatar = async (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      flash("Use a JPEG, PNG or WebP image.", true);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      flash("The image must be smaller than 2 MB.", true);
      return;
    }
    setUploading(true);
    setError("");
    try {
      const supabase = getSupabaseBrowserClient();
      const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${profile.id}/${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new WorkspaceApiError("Could not upload the image.", 500);
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const updated = await apiRequest<{ profile: Profile; preferences: Preferences }>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ avatarUrl: data.publicUrl }),
      });
      setAvatarUrl(updated.profile.avatarUrl);
      onUpdated(updated.profile, updated.preferences);
      flash("Profile picture updated.");
    } catch (caught) {
      flash(caught instanceof WorkspaceApiError ? caught.message : "Could not upload the image.", true);
    } finally {
      setUploading(false);
    }
  };

  const changePin = async () => {
    setError("");
    setNotice("");
    if (!/^[0-9]{4,8}$/.test(newPin)) {
      flash("The new PIN must contain 4 to 8 digits.", true);
      return;
    }
    if (newPin !== confirmPin) {
      flash("The new PINs do not match.", true);
      return;
    }
    setSaving("pin");
    try {
      await apiRequest("/api/workspace/pin", {
        method: "POST",
        body: JSON.stringify({ action: "set", pin: newPin, currentPin }),
      });
      setCurrentPin("");
      setNewPin("");
      setConfirmPin("");
      flash("Workspace PIN changed.");
    } catch (caught) {
      flash(caught instanceof WorkspaceApiError ? caught.message : "Could not change the PIN.", true);
    } finally {
      setSaving("");
    }
  };

  const requestNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
    flash(
      permission === "granted"
        ? "Desktop notifications enabled."
        : "Desktop notifications were not enabled.",
      permission !== "granted",
    );
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (newPassword !== confirmPassword) {
      flash("The new passwords do not match.", true);
      return;
    }
    setSaving("password");
    try {
      await apiRequest("/api/account/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      flash("Password changed.");
    } catch (caught) {
      flash(caught instanceof WorkspaceApiError ? caught.message : "Could not change the password.", true);
    } finally {
      setSaving("");
    }
  };

  const unblock = async (userId: string) => {
    setSaving(`unblock-${userId}`);
    try {
      await apiRequest(`/api/blocks?userId=${encodeURIComponent(userId)}`, { method: "DELETE" });
      setBlocked((current) => current.filter((user) => user.id !== userId));
      flash("User unblocked.");
    } catch (caught) {
      flash(caught instanceof WorkspaceApiError ? caught.message : "Could not unblock the user.", true);
    } finally {
      setSaving("");
    }
  };

  const deleteAccount = async () => {
    setSaving("delete");
    setError("");
    try {
      await apiRequest("/api/account", {
        method: "DELETE",
        body: JSON.stringify({ password: deletePassword, confirmation: deleteConfirm }),
      });
      onSignOut();
    } catch (caught) {
      flash(caught instanceof WorkspaceApiError ? caught.message : "Could not delete the account.", true);
      setSaving("");
    }
  };

  return (
    <Modal title="Workspace settings" subtitle="Profile, privacy and account controls." onClose={onClose} width="lg">
      <div className="border-b border-[var(--line)] px-4">
        <div className="flex gap-1">
          {[
            { id: "profile" as const, label: "Profile", icon: UserRound },
            { id: "privacy" as const, label: "Privacy", icon: ShieldCheck },
            { id: "account" as const, label: "Account", icon: Ban },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setError("");
                  setNotice("");
                }}
                className={`focus-ring flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-[11px] font-medium ${
                  tab === item.id
                    ? "border-navy-800 text-ink-900 dark:border-[#a9c4e2] dark:text-ink-50"
                    : "border-transparent text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100"
                }`}
              >
                <Icon size={12} /> {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4">
        {(error || notice) && (
          <p
            className={`mb-3 rounded-[3px] border px-2.5 py-2 text-[10px] leading-4 ${
              error
                ? "border-[#d9b3b3] bg-[#fbf2f2] text-[#8b2f2f] dark:border-[#5c3434] dark:bg-[#2a1d1d] dark:text-[#e3a3a3]"
                : "border-[#a9c4b0] bg-[#f1f7f2] text-[#315c3b] dark:border-[#3d5b43] dark:bg-[#1b2620] dark:text-[#b9d8c0]"
            }`}
          >
            {error || notice}
          </p>
        )}

        {tab === "profile" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Avatar name={displayName || profile.username} url={avatarUrl} size={56} />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="focus-ring absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--panel)] text-ink-500 hover:text-ink-800 dark:text-ink-300 dark:hover:text-ink-50"
                  title="Change profile picture"
                  aria-label="Change profile picture"
                >
                  {uploading ? <Loader2 size={11} className="animate-spin" /> : <Camera size={11} />}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void uploadAvatar(file);
                    event.target.value = "";
                  }}
                />
              </div>
              <div>
                <div className="text-[12px] font-semibold text-ink-900 dark:text-ink-50">{profile.displayName}</div>
                <div className="text-[10px] text-ink-400">@{profile.username}</div>
                <div className="text-[10px] text-ink-400">{email}</div>
              </div>
            </div>

            <Field
              label="Display name"
              name="display_name"
              value={displayName}
              onChange={setDisplayName}
              maxLength={60}
              autoComplete="name"
            />
            <label className="block">
              <span className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-ink-700 dark:text-ink-200">
                Bio
                <span className="font-normal text-ink-400">{bio.length}/280</span>
              </span>
              <textarea
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                maxLength={280}
                rows={3}
                className="focus-ring w-full resize-none rounded-[3px] border border-ink-200 bg-white px-3 py-2 text-[12px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
                placeholder="A short description for your profile."
              />
            </label>
            <div className="rounded-[3px] border border-[var(--line)] bg-[var(--panel-muted)] px-3 py-2 text-[10px] leading-4 text-ink-500 dark:text-ink-400">
              Usernames are unique and cannot be changed here. Contact support if you need to migrate an
              account.
            </div>
            <button
              type="button"
              onClick={() => void saveProfile()}
              disabled={saving === "profile"}
              className="focus-ring flex items-center justify-center gap-2 rounded-[3px] bg-navy-900 px-3 py-2 text-[11px] font-medium text-white hover:bg-navy-800 disabled:opacity-60 dark:bg-navy-600"
            >
              {saving === "profile" && <Loader2 size={13} className="animate-spin" />}
              Save profile
            </button>
          </div>
        )}

        {tab === "privacy" && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-ink-700 dark:text-ink-200">Theme</span>
                <select
                  value={prefs.theme}
                  onChange={(event) => setPrefs({ ...prefs, theme: event.target.value as Preferences["theme"] })}
                  className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-[11px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-ink-700 dark:text-ink-200">
                  Online visibility
                </span>
                <select
                  value={prefs.onlineVisibility}
                  onChange={(event) =>
                    setPrefs({ ...prefs, onlineVisibility: event.target.value as Preferences["onlineVisibility"] })
                  }
                  className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-[11px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
                >
                  <option value="everyone">Everyone</option>
                  <option value="contacts">Contacts only</option>
                  <option value="nobody">Nobody</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-ink-700 dark:text-ink-200">
                Automatic workspace lock
              </span>
              <select
                value={prefs.workspaceAutoLockMinutes}
                onChange={(event) =>
                  setPrefs({ ...prefs, workspaceAutoLockMinutes: Number(event.target.value) })
                }
                className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-[11px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
              >
                {[1, 2, 5, 10, 15, 30, 60].map((minutes) => (
                  <option key={minutes} value={minutes}>
                    After {minutes} {minutes === 1 ? "minute" : "minutes"} of inactivity
                  </option>
                ))}
              </select>
            </label>

            <div className="rounded-[3px] border border-[var(--line)] p-3">
              <h3 className="text-[11px] font-semibold text-ink-800 dark:text-ink-100">Workspace PIN</h3>
              <p className="mt-0.5 text-[9px] leading-4 text-ink-400 dark:text-ink-500">
                Change the PIN used to unlock private conversations.
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={currentPin}
                  onChange={(event) => setCurrentPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
                  placeholder="Current PIN"
                  aria-label="Current workspace PIN"
                  className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-center font-mono text-[11px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={newPin}
                  onChange={(event) => setNewPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
                  placeholder="New PIN"
                  aria-label="New workspace PIN"
                  className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-center font-mono text-[11px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={8}
                  value={confirmPin}
                  onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
                  placeholder="Confirm PIN"
                  aria-label="Confirm new workspace PIN"
                  className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-center font-mono text-[11px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
                />
              </div>
              <button
                type="button"
                onClick={() => void changePin()}
                disabled={saving === "pin" || !currentPin || !newPin || !confirmPin}
                className="focus-ring mt-2 flex items-center gap-1.5 rounded-[3px] border border-ink-200 px-2.5 py-1.5 text-[10px] font-medium text-ink-700 hover:bg-ink-50 disabled:opacity-50 dark:border-ink-700 dark:text-ink-200 dark:hover:bg-ink-800"
              >
                {saving === "pin" && <Loader2 size={12} className="animate-spin" />}
                Change PIN
              </button>
            </div>

            <div className="space-y-2">
              {[
                {
                  key: "allowContactRequests" as const,
                  label: "Allow contact requests",
                  description: "People can send you friend requests.",
                },
                {
                  key: "messagePreviews" as const,
                  label: "Show message previews in notifications",
                  description: "Off by default. Message text stays hidden in system notifications.",
                },
                {
                  key: "notificationsEnabled" as const,
                  label: "In-app notifications",
                  description: "Show unread counters and new message signals.",
                },
                {
                  key: "notificationSound" as const,
                  label: "Notification sound",
                  description: "Play a short sound for new messages when the tab is active.",
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-start gap-2.5 rounded-[3px] border border-[var(--line)] px-3 py-2.5"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[item.key])}
                    onChange={(event) => setPrefs({ ...prefs, [item.key]: event.target.checked })}
                    className="mt-0.5 h-3.5 w-3.5 accent-[#10203a]"
                  />
                  <span>
                    <span className="block text-[11px] font-medium text-ink-800 dark:text-ink-100">{item.label}</span>
                    <span className="block text-[9px] leading-4 text-ink-400 dark:text-ink-500">
                      {item.description}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            {typeof window !== "undefined" &&
              "Notification" in window &&
              notificationPermission !== "granted" && (
                <button
                  type="button"
                  onClick={() => void requestNotifications()}
                  className="focus-ring flex items-center gap-1.5 rounded-[3px] border border-ink-200 px-2.5 py-1.5 text-[10px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
                >
                  <Bell size={12} /> Enable desktop notifications
                </button>
              )}

            <button
              type="button"
              onClick={() => void savePreferences()}
              disabled={saving === "preferences"}
              className="focus-ring flex items-center justify-center gap-2 rounded-[3px] bg-navy-900 px-3 py-2 text-[11px] font-medium text-white hover:bg-navy-800 disabled:opacity-60 dark:bg-navy-600"
            >
              {saving === "preferences" && <Loader2 size={13} className="animate-spin" />}
              Save preferences
            </button>
          </div>
        )}

        {tab === "account" && (
          <div className="space-y-5">
            <section>
              <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
                Change password
              </h3>
              <form onSubmit={changePassword} className="space-y-2.5">
                <Field
                  label="Current password"
                  name="current_password"
                  type="password"
                  value={currentPassword}
                  onChange={setCurrentPassword}
                  autoComplete="current-password"
                />
                <Field
                  label="New password"
                  name="new_password"
                  type="password"
                  value={newPassword}
                  onChange={setNewPassword}
                  autoComplete="new-password"
                  hint="10+ characters"
                />
                <Field
                  label="Confirm new password"
                  name="confirm_new_password"
                  type="password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  autoComplete="new-password"
                />
                <button
                  type="submit"
                  disabled={saving === "password"}
                  className="focus-ring flex items-center justify-center gap-2 rounded-[3px] border border-ink-200 px-3 py-2 text-[11px] font-medium text-ink-700 hover:bg-ink-50 disabled:opacity-60 dark:border-ink-700 dark:text-ink-200 dark:hover:bg-ink-800"
                >
                  {saving === "password" && <Loader2 size={13} className="animate-spin" />}
                  Update password
                </button>
              </form>
            </section>

            <section className="border-t border-[var(--line)] pt-4">
              <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
                Blocked users
              </h3>
              {blocked.length === 0 ? (
                <p className="rounded-[3px] border border-[var(--line)] px-3 py-2.5 text-[10px] text-ink-400">
                  You have not blocked anyone.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {blocked.map((user) => (
                    <li key={user.id} className="flex items-center gap-2 rounded-[3px] px-2 py-1.5">
                      <Avatar name={user.displayName} url={user.avatarUrl} size={26} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10px] font-medium text-ink-800 dark:text-ink-100">
                          {user.displayName}
                        </div>
                        <div className="truncate text-[9px] text-ink-400">@{user.username}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void unblock(user.id)}
                        disabled={saving === `unblock-${user.id}`}
                        className="focus-ring rounded-[3px] border border-ink-200 px-2 py-1 text-[9px] font-medium text-ink-500 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
                      >
                        Unblock
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="border-t border-[var(--line)] pt-4">
              <button
                type="button"
                onClick={onSignOut}
                className="focus-ring flex w-full items-center justify-center gap-2 rounded-[3px] border border-ink-200 px-3 py-2 text-[11px] font-medium text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-200 dark:hover:bg-ink-800"
              >
                <LogOut size={13} /> Sign out
              </button>
            </section>

            <section className="border-t border-[var(--line)] pt-4">
              <h3 className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#a83232] dark:text-[#e08c8c]">
                <Trash2 size={11} /> Delete account
              </h3>
              <p className="mb-2 text-[10px] leading-4 text-ink-500 dark:text-ink-400">
                This permanently removes your profile, conversations, messages and preferences.
              </p>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="focus-ring rounded-[3px] border border-[#d9b3b3] px-3 py-2 text-[10px] font-medium text-[#8b2f2f] hover:bg-[#fbf2f2] dark:border-[#5c3434] dark:text-[#e3a3a3] dark:hover:bg-[#2a1d1d]"
                >
                  Delete my account
                </button>
              ) : (
                <div className="space-y-2 rounded-[3px] border border-[#d9b3b3] bg-[#fbf2f2] p-3 dark:border-[#5c3434] dark:bg-[#2a1d1d]">
                  <Field
                    label="Password"
                    name="delete_password"
                    type="password"
                    value={deletePassword}
                    onChange={setDeletePassword}
                    autoComplete="current-password"
                  />
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-medium text-[#8b2f2f] dark:text-[#e3a3a3]">
                      Type DELETE to confirm
                    </span>
                    <input
                      value={deleteConfirm}
                      onChange={(event) => setDeleteConfirm(event.target.value)}
                      className="focus-ring w-full rounded-[3px] border border-[#d9b3b3] bg-white px-2.5 py-2 text-[11px] text-ink-900 dark:border-[#5c3434] dark:bg-ink-900 dark:text-ink-100"
                    />
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void deleteAccount()}
                      disabled={saving === "delete" || deleteConfirm !== "DELETE" || !deletePassword}
                      className="focus-ring flex items-center gap-1.5 rounded-[3px] bg-[#8b2f2f] px-2.5 py-1.5 text-[10px] font-medium text-white disabled:opacity-50"
                    >
                      {saving === "delete" && <Loader2 size={12} className="animate-spin" />}
                      Delete permanently
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="focus-ring rounded-[3px] border border-[#d9b3b3] px-2.5 py-1.5 text-[10px] font-medium text-[#8b2f2f] dark:border-[#5c3434] dark:text-[#e3a3a3]"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </Modal>
  );
}
