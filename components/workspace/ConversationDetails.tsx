"use client";

import { useEffect, useRef, useState } from "react";
import {
  Ban,
  Bell,
  BellOff,
  Camera,
  Check,
  Flag,
  Loader2,
  LogOut,
  Pin,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  X,
} from "lucide-react";
import type { ConversationDetails as Details, ConversationSummary, FriendSummary, Profile } from "@/lib/types";
import { apiRequest, WorkspaceApiError } from "@/lib/workspace-api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { conversationAvatar, conversationTitle, formatLastSeen } from "@/lib/workspace-utils";
import Avatar from "./Avatar";
import Modal from "./Modal";

type ConversationDetailsProps = {
  details: Details;
  conversation: ConversationSummary;
  profile: Profile;
  friends: FriendSummary[];
  isOnline: (userId: string) => boolean;
  onClose: () => void;
  onUpdated: () => Promise<void>;
  onLeft: () => void;
  onBlocked: () => void;
  onReport: (user: FriendSummary) => void;
  onOpenContacts: () => void;
};

export default function ConversationDetails({
  details,
  conversation,
  profile,
  friends,
  isOnline,
  onClose,
  onUpdated,
  onLeft,
  onBlocked,
  onReport,
  onOpenContacts,
}: ConversationDetailsProps) {
  const [name, setName] = useState(details.conversation.name ?? "");
  const [editingName, setEditingName] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const isGroup = details.conversation.type === "group";
  const other = details.members.find((member) => member.userId !== profile.id);
  const canManage = details.me.role === "owner" || details.me.role === "admin";
  const title = conversationTitle(conversation, profile.id);
  const avatar = conversationAvatar(conversation, profile.id);
  const memberIds = new Set(details.members.map((member) => member.userId));
  const addableFriends = friends.filter((friend) => !memberIds.has(friend.id));

  useEffect(() => {
    setName(details.conversation.name ?? "");
  }, [details.conversation.name]);

  const run = async (key: string, action: () => Promise<void>, success?: string) => {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      await action();
      if (success) setNotice(success);
      await onUpdated();
    } catch (caught) {
      setError(caught instanceof WorkspaceApiError ? caught.message : "The action failed.");
    } finally {
      setBusy("");
    }
  };

  const saveName = async () => {
    if (!name.trim()) {
      setError("Group name is required.");
      return;
    }
    await run(
      "name",
      async () => {
        await apiRequest(`/api/conversations/${details.conversation.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name: name.trim() }),
        });
        setEditingName(false);
      },
      "Group name updated.",
    );
  };

  const uploadIcon = async (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Use a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("The image must be smaller than 2 MB.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const supabase = getSupabaseBrowserClient();
      const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${details.conversation.id}/${Date.now()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from("group-icons")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new WorkspaceApiError("Could not upload the image.", 500);
      const { data } = supabase.storage.from("group-icons").getPublicUrl(path);
      await apiRequest(`/api/conversations/${details.conversation.id}`, {
        method: "PATCH",
        body: JSON.stringify({ iconUrl: data.publicUrl }),
      });
      await onUpdated();
      setNotice("Group icon updated.");
    } catch (caught) {
      setError(caught instanceof WorkspaceApiError ? caught.message : "Could not upload the image.");
    } finally {
      setUploading(false);
    }
  };

  const memberAction = async (userId: string, action: "remove" | "promote" | "demote") => {
    await run(
      `${action}-${userId}`,
      async () => {
        await apiRequest(`/api/conversations/${details.conversation.id}/members`, {
          method: "PATCH",
          body: JSON.stringify({ userId, action }),
        });
      },
      "Member updated.",
    );
  };

  const addMembers = async () => {
    if (selectedFriends.length === 0) return;
    await run(
      "add-members",
      async () => {
        await apiRequest(`/api/conversations/${details.conversation.id}/members`, {
          method: "POST",
          body: JSON.stringify({ userIds: selectedFriends }),
        });
        setAddOpen(false);
        setSelectedFriends([]);
      },
      "Members added.",
    );
  };

  const leave = async (mode: "leave" | "delete") => {
    setBusy("leave");
    setError("");
    try {
      await apiRequest(`/api/conversations/${details.conversation.id}?mode=${mode}`, {
        method: "DELETE",
      });
      onLeft();
    } catch (caught) {
      setError(caught instanceof WorkspaceApiError ? caught.message : "Could not leave the conversation.");
      setBusy("");
    }
  };

  const block = async () => {
    if (!other) return;
    setBusy("block");
    setError("");
    try {
      await apiRequest("/api/blocks", {
        method: "POST",
        body: JSON.stringify({ userId: other.userId }),
      });
      onBlocked();
    } catch (caught) {
      setError(caught instanceof WorkspaceApiError ? caught.message : "Could not block the user.");
      setBusy("");
    }
  };

  const togglePreference = async (field: "pinned" | "muted") => {
    await run(
      field,
      async () => {
        await apiRequest(`/api/conversations/${details.conversation.id}/preferences`, {
          method: "PATCH",
          body: JSON.stringify({ [field]: !details.me[field] }),
        });
      },
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--panel)]">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--line)] px-3">
        <h2 className="text-[12px] font-semibold text-ink-900 dark:text-ink-50">Details</h2>
        <button
          type="button"
          onClick={onClose}
          className="focus-ring rounded-[3px] p-1.5 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800"
          aria-label="Close details"
        >
          <X size={15} />
        </button>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3">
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

        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <Avatar name={avatar.name} url={avatar.url} size={64} square={isGroup} />
            {isGroup && canManage && (
              <>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="focus-ring absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--panel)] text-ink-500 hover:text-ink-800 dark:text-ink-300 dark:hover:text-ink-50"
                  title="Change group icon"
                  aria-label="Change group icon"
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
                    if (file) void uploadIcon(file);
                    event.target.value = "";
                  }}
                />
              </>
            )}
          </div>
          {isGroup && editingName ? (
            <div className="mt-2 flex w-full items-center gap-1">
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                className="focus-ring min-w-0 flex-1 rounded-[3px] border border-ink-200 bg-white px-2 py-1 text-center text-[12px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
                autoFocus
              />
              <button
                type="button"
                onClick={() => void saveName()}
                disabled={busy === "name"}
                className="focus-ring rounded-[3px] bg-navy-900 p-1.5 text-white dark:bg-navy-600"
                aria-label="Save group name"
              >
                <Check size={12} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingName(false);
                  setName(details.conversation.name ?? "");
                }}
                className="focus-ring rounded-[3px] border border-ink-200 p-1.5 text-ink-500 dark:border-ink-700 dark:text-ink-300"
                aria-label="Cancel name edit"
              >
                <X size={12} />
              </button>
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-1.5">
              <h3 className="max-w-[190px] truncate text-[13px] font-semibold text-ink-900 dark:text-ink-50">
                {isGroup ? details.conversation.name || "Group" : other?.displayName ?? title}
              </h3>
              {isGroup && canManage && (
                <button
                  type="button"
                  onClick={() => setEditingName(true)}
                  className="focus-ring rounded-[2px] p-1 text-ink-400 hover:text-ink-700 dark:hover:text-ink-200"
                  aria-label="Edit group name"
                >
                  <span className="text-[9px] font-medium">Edit</span>
                </button>
              )}
            </div>
          )}
          <p className="mt-0.5 text-[10px] text-ink-400 dark:text-ink-500">
            {isGroup
              ? `${details.members.length} members`
              : other
                ? `@${other.username}`
                : "Direct conversation"}
          </p>
          {!isGroup && other && (
            <p className="mt-1 text-[10px] text-ink-400 dark:text-ink-500">
              {isOnline(other.userId) ? "Online" : formatLastSeen(other.lastSeenAt)}
            </p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => void togglePreference("pinned")}
            disabled={busy === "pinned"}
            className={`focus-ring flex items-center justify-center gap-1.5 rounded-[3px] border px-2 py-1.5 text-[10px] font-medium ${
              details.me.pinned
                ? "border-navy-300 bg-navy-50 text-navy-900 dark:border-navy-600 dark:bg-ink-800 dark:text-ink-50"
                : "border-ink-200 text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
            }`}
          >
            <Pin size={11} /> {details.me.pinned ? "Pinned" : "Pin"}
          </button>
          <button
            type="button"
            onClick={() => void togglePreference("muted")}
            disabled={busy === "muted"}
            className={`focus-ring flex items-center justify-center gap-1.5 rounded-[3px] border px-2 py-1.5 text-[10px] font-medium ${
              details.me.muted
                ? "border-navy-300 bg-navy-50 text-navy-900 dark:border-navy-600 dark:bg-ink-800 dark:text-ink-50"
                : "border-ink-200 text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
            }`}
          >
            {details.me.muted ? <BellOff size={11} /> : <Bell size={11} />}
            {details.me.muted ? "Muted" : "Mute"}
          </button>
        </div>

        {isGroup && (
          <section className="mt-5">
            <div className="mb-1.5 flex items-center justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
                Members
              </h3>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="focus-ring flex items-center gap-1 rounded-[2px] text-[9px] font-medium text-navy-700 hover:underline dark:text-[#a9c4e2]"
                >
                  <UserPlus size={10} /> Add
                </button>
              )}
            </div>
            <ul className="space-y-0.5">
              {details.members.map((member) => {
                const isSelf = member.userId === profile.id;
                const canActOn =
                  !isSelf &&
                  member.role !== "owner" &&
                  (details.me.role === "owner" ||
                    (details.me.role === "admin" && member.role === "member"));
                return (
                  <li key={member.userId} className="flex items-center gap-2 rounded-[3px] px-1 py-1.5">
                    <span className="relative">
                      <Avatar name={member.displayName} url={member.avatarUrl} size={26} />
                      {isOnline(member.userId) && (
                        <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-2 border-[var(--panel)] bg-[#4d7c5b]" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[10px] font-medium text-ink-800 dark:text-ink-100">
                        {member.displayName}
                        {isSelf && <span className="ml-1 text-ink-400">(you)</span>}
                      </div>
                      <div className="truncate text-[9px] text-ink-400">@{member.username}</div>
                    </div>
                    {member.role !== "member" && (
                      <span className="rounded-[2px] border border-ink-200 px-1 py-0.5 text-[8px] font-medium uppercase tracking-wide text-ink-500 dark:border-ink-700 dark:text-ink-400">
                        {member.role}
                      </span>
                    )}
                    {canActOn && (
                      <div className="flex items-center gap-0.5">
                        {details.me.role === "owner" && (
                          <button
                            type="button"
                            onClick={() =>
                              void memberAction(member.userId, member.role === "admin" ? "demote" : "promote")
                            }
                            disabled={busy === `promote-${member.userId}` || busy === `demote-${member.userId}`}
                            className="focus-ring rounded-[2px] p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-ink-800 dark:hover:text-ink-200"
                            title={member.role === "admin" ? "Remove administrator" : "Make administrator"}
                            aria-label={member.role === "admin" ? "Remove administrator" : "Make administrator"}
                          >
                            <Shield size={11} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void memberAction(member.userId, "remove")}
                          disabled={busy === `remove-${member.userId}`}
                          className="focus-ring rounded-[2px] p-1 text-ink-400 hover:bg-ink-100 hover:text-[#a83232] dark:hover:bg-ink-800 dark:hover:text-[#e08c8c]"
                          title="Remove member"
                          aria-label="Remove member"
                        >
                          <UserMinus size={11} />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {!isGroup && other && (
          <section className="mt-5">
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
              About
            </h3>
            <p className="rounded-[3px] border border-[var(--line)] px-2.5 py-2 text-[10px] leading-4 text-ink-500 dark:text-ink-400">
              {friends.find((friend) => friend.id === other.userId)?.bio || "No profile description."}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onReport({
                  id: other.userId,
                  username: other.username,
                  displayName: other.displayName,
                  avatarUrl: other.avatarUrl,
                  bio: "",
                  lastSeenAt: other.lastSeenAt,
                })}
                className="focus-ring flex items-center justify-center gap-1.5 rounded-[3px] border border-ink-200 px-2 py-1.5 text-[10px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
              >
                <Flag size={11} /> Report
              </button>
              <button
                type="button"
                onClick={() => setConfirmBlock(true)}
                className="focus-ring flex items-center justify-center gap-1.5 rounded-[3px] border border-ink-200 px-2 py-1.5 text-[10px] font-medium text-[#a83232] hover:bg-[#fbf2f2] dark:border-ink-700 dark:text-[#e08c8c] dark:hover:bg-[#2a1d1d]"
              >
                <Ban size={11} /> Block
              </button>
            </div>
            {confirmBlock && (
              <div className="mt-2 rounded-[3px] border border-[#d9b3b3] bg-[#fbf2f2] p-2 dark:border-[#5c3434] dark:bg-[#2a1d1d]">
                <p className="text-[10px] leading-4 text-[#8b2f2f] dark:text-[#e3a3a3]">
                  Block {other.displayName}? This removes the friendship and stops messaging.
                </p>
                <div className="mt-2 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void block()}
                    disabled={busy === "block"}
                    className="focus-ring rounded-[2px] bg-[#8b2f2f] px-2 py-1 text-[9px] font-medium text-white disabled:opacity-60"
                  >
                    Confirm block
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBlock(false)}
                    className="focus-ring rounded-[2px] border border-[#d9b3b3] px-2 py-1 text-[9px] font-medium text-[#8b2f2f] dark:border-[#5c3434] dark:text-[#e3a3a3]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        <section className="mt-5 border-t border-[var(--line)] pt-3">
          {!confirmLeave ? (
            <button
              type="button"
              onClick={() => setConfirmLeave(true)}
              className="focus-ring flex w-full items-center justify-center gap-1.5 rounded-[3px] border border-ink-200 px-2 py-1.5 text-[10px] font-medium text-[#a83232] hover:bg-[#fbf2f2] dark:border-ink-700 dark:text-[#e08c8c] dark:hover:bg-[#2a1d1d]"
            >
              {isGroup && details.me.role === "owner" ? <Trash2 size={11} /> : <LogOut size={11} />}
              {isGroup && details.me.role === "owner" ? "Delete group" : "Leave conversation"}
            </button>
          ) : (
            <div className="rounded-[3px] border border-[#d9b3b3] bg-[#fbf2f2] p-2 dark:border-[#5c3434] dark:bg-[#2a1d1d]">
              <p className="text-[10px] leading-4 text-[#8b2f2f] dark:text-[#e3a3a3]">
                {isGroup && details.me.role === "owner"
                  ? "Delete this group for every member? This cannot be undone."
                  : "Leave this conversation? Your message history remains for other members."}
              </p>
              <div className="mt-2 flex gap-1.5">
                <button
                  type="button"
                  onClick={() => void leave(isGroup && details.me.role === "owner" ? "delete" : "leave")}
                  disabled={busy === "leave"}
                  className="focus-ring rounded-[2px] bg-[#8b2f2f] px-2 py-1 text-[9px] font-medium text-white disabled:opacity-60"
                >
                  {isGroup && details.me.role === "owner" ? "Delete group" : "Leave"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLeave(false)}
                  className="focus-ring rounded-[2px] border border-[#d9b3b3] px-2 py-1 text-[9px] font-medium text-[#8b2f2f] dark:border-[#5c3434] dark:text-[#e3a3a3]"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {addOpen && (
        <Modal title="Add members" subtitle="Only friends can be added." onClose={() => setAddOpen(false)} width="sm">
          <div className="p-4">
            {addableFriends.length === 0 ? (
              <div className="py-6 text-center">
                <p className="text-[10px] text-ink-400">No friends are available to add.</p>
                <button
                  type="button"
                  onClick={onOpenContacts}
                  className="focus-ring mt-2 text-[10px] font-medium text-navy-700 hover:underline dark:text-[#a9c4e2]"
                >
                  Open contacts
                </button>
              </div>
            ) : (
              <ul className="scrollbar-thin max-h-[260px] space-y-0.5 overflow-y-auto">
                {addableFriends.map((friend) => {
                  const checked = selectedFriends.includes(friend.id);
                  return (
                    <li key={friend.id}>
                      <label className="flex cursor-pointer items-center gap-2 rounded-[3px] px-2 py-1.5 hover:bg-ink-50 dark:hover:bg-ink-800">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedFriends((current) =>
                              checked ? current.filter((id) => id !== friend.id) : [...current, friend.id],
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#10203a]"
                        />
                        <Avatar name={friend.displayName} url={friend.avatarUrl} size={26} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[11px] font-medium text-ink-800 dark:text-ink-100">
                            {friend.displayName}
                          </span>
                          <span className="block truncate text-[9px] text-ink-400">@{friend.username}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            <button
              type="button"
              onClick={() => void addMembers()}
              disabled={selectedFriends.length === 0 || busy === "add-members"}
              className="focus-ring mt-3 flex w-full items-center justify-center gap-2 rounded-[3px] bg-navy-900 px-3 py-2 text-[11px] font-medium text-white hover:bg-navy-800 disabled:opacity-50 dark:bg-navy-600"
            >
              {busy === "add-members" && <Loader2 size={13} className="animate-spin" />}
              Add selected
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
