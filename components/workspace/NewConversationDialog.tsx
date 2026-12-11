"use client";

import { useState } from "react";
import { Loader2, MessageSquare, Users } from "lucide-react";
import type { FriendSummary } from "@/lib/types";
import Avatar from "./Avatar";
import Modal from "./Modal";

type NewConversationDialogProps = {
  friends: FriendSummary[];
  onClose: () => void;
  onCreateDirect: (userId: string) => Promise<boolean>;
  onCreateGroup: (name: string, memberIds: string[]) => Promise<boolean>;
  onOpenContacts: () => void;
};

export default function NewConversationDialog({
  friends,
  onClose,
  onCreateDirect,
  onCreateGroup,
  onOpenContacts,
}: NewConversationDialogProps) {
  const [tab, setTab] = useState<"direct" | "group">("direct");
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const startDirect = async (userId: string) => {
    setError("");
    setLoading(true);
    try {
      const ok = await onCreateDirect(userId);
      if (ok) onClose();
    } finally {
      setLoading(false);
    }
  };

  const createGroup = async () => {
    setError("");
    if (!name.trim()) {
      setError("Enter a group name.");
      return;
    }
    if (selected.length === 0) {
      setError("Select at least one member.");
      return;
    }
    setLoading(true);
    try {
      const ok = await onCreateGroup(name.trim(), selected);
      if (ok) onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="New conversation" subtitle="Direct messages require a friendship." onClose={onClose}>
      <div className="border-b border-[var(--line)] px-4">
        <div className="flex gap-1">
          {(["direct", "group"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`focus-ring border-b-2 px-3 py-2.5 text-[11px] font-medium ${
                tab === item
                  ? "border-navy-800 text-ink-900 dark:border-[#a9c4e2] dark:text-ink-50"
                  : "border-transparent text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100"
              }`}
            >
              {item === "direct" ? "Direct message" : "Group chat"}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4">
        {tab === "direct" ? (
          friends.length === 0 ? (
            <div className="py-8 text-center">
              <Users size={22} className="mx-auto text-ink-300 dark:text-ink-600" strokeWidth={1.5} />
              <p className="mt-2 text-[11px] font-medium text-ink-600 dark:text-ink-300">No contacts yet</p>
              <p className="mt-1 text-[10px] text-ink-400 dark:text-ink-500">Find people and send a friend request first.</p>
              <button
                type="button"
                onClick={onOpenContacts}
                className="focus-ring mt-3 rounded-[3px] border border-ink-200 px-2.5 py-1.5 text-[10px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
              >
                Open contacts
              </button>
            </div>
          ) : (
            <ul className="space-y-0.5">
              {friends.map((friend) => (
                <li key={friend.id}>
                  <button
                    type="button"
                    onClick={() => void startDirect(friend.id)}
                    disabled={loading}
                    className="focus-ring flex w-full items-center gap-2.5 rounded-[3px] px-2 py-2 text-left hover:bg-ink-50 disabled:opacity-60 dark:hover:bg-ink-800"
                  >
                    <Avatar name={friend.displayName} url={friend.avatarUrl} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-semibold text-ink-800 dark:text-ink-100">
                        {friend.displayName}
                      </span>
                      <span className="block truncate text-[9px] text-ink-400 dark:text-ink-500">@{friend.username}</span>
                    </span>
                    <MessageSquare size={14} className="text-ink-400" />
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-ink-700 dark:text-ink-200">Group name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                placeholder="Project team"
                className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-[12px] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
              />
            </label>
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-ink-700 dark:text-ink-200">
                <span>Members</span>
                <span className="font-normal text-ink-400">{selected.length} selected</span>
              </div>
              {friends.length === 0 ? (
                <p className="rounded-[3px] border border-[var(--line)] px-3 py-4 text-center text-[10px] text-ink-400">
                  Add contacts before creating a group.
                </p>
              ) : (
                <ul className="scrollbar-thin max-h-[220px] space-y-0.5 overflow-y-auto rounded-[3px] border border-[var(--line)] p-1">
                  {friends.map((friend) => {
                    const checked = selected.includes(friend.id);
                    return (
                      <li key={friend.id}>
                        <label className="flex cursor-pointer items-center gap-2.5 rounded-[3px] px-2 py-1.5 hover:bg-ink-50 dark:hover:bg-ink-800">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelected((current) =>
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
            </div>
            {error && <p className="text-[10px] text-[#a83232] dark:text-[#e08c8c]">{error}</p>}
            <button
              type="button"
              onClick={() => void createGroup()}
              disabled={loading || friends.length === 0}
              className="focus-ring flex w-full items-center justify-center gap-2 rounded-[3px] bg-navy-900 px-3 py-2 text-[11px] font-medium text-white hover:bg-navy-800 disabled:opacity-50 dark:bg-navy-600 dark:hover:bg-navy-500"
            >
              {loading && <Loader2 size={13} className="animate-spin" />}
              Create group
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
