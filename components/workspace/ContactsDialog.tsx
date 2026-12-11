"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, MessageSquare, Search, UserMinus, UserPlus, X } from "lucide-react";
import type { FriendRequestSummary, FriendSummary } from "@/lib/types";
import { apiRequest, WorkspaceApiError } from "@/lib/workspace-api";
import Avatar from "./Avatar";
import Modal from "./Modal";

type ContactsDialogProps = {
  friends: FriendSummary[];
  incoming: FriendRequestSummary[];
  outgoing: FriendRequestSummary[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onStartChat: (userId: string) => Promise<boolean>;
};

export default function ContactsDialog({
  friends,
  incoming,
  outgoing,
  onClose,
  onRefresh,
  onStartChat,
}: ContactsDialogProps) {
  const [tab, setTab] = useState<"friends" | "requests" | "find">("friends");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FriendSummary[]>([]);
  const [searching, setSearching] = useState(false);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (tab !== "find" || query.trim().length < 2) {
      setResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setSearching(true);
      setError("");
      try {
        const data = await apiRequest<{ users: FriendSummary[] }>(
          `/api/users/search?q=${encodeURIComponent(query.trim())}`,
        );
        setResults(data.users);
      } catch (caught) {
        setError(caught instanceof WorkspaceApiError ? caught.message : "Search failed.");
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, tab]);

  const friendIds = new Set(friends.map((friend) => friend.id));

  const act = async (key: string, body: Record<string, unknown>, success: string) => {
    setBusy(key);
    setError("");
    setMessage("");
    try {
      await apiRequest("/api/friends", { method: "POST", body: JSON.stringify(body) });
      setMessage(success);
      await onRefresh();
    } catch (caught) {
      setError(caught instanceof WorkspaceApiError ? caught.message : "The action failed.");
    } finally {
      setBusy("");
    }
  };

  const startChat = async (userId: string) => {
    setBusy(`chat-${userId}`);
    try {
      const ok = await onStartChat(userId);
      if (ok) onClose();
    } finally {
      setBusy("");
    }
  };

  return (
    <Modal title="Contacts" subtitle="Friends, requests and people search." onClose={onClose} width="lg">
      <div className="border-b border-[var(--line)] px-4">
        <div className="flex gap-1">
          {[
            { id: "friends" as const, label: `Friends (${friends.length})` },
            { id: "requests" as const, label: `Requests (${incoming.length})` },
            { id: "find" as const, label: "Find people" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`focus-ring border-b-2 px-3 py-2.5 text-[11px] font-medium ${
                tab === item.id
                  ? "border-navy-800 text-ink-900 dark:border-[#a9c4e2] dark:text-ink-50"
                  : "border-transparent text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4">
        {(message || error) && (
          <p
            className={`mb-3 rounded-[3px] border px-2.5 py-2 text-[10px] ${
              error
                ? "border-[#d9b3b3] bg-[#fbf2f2] text-[#8b2f2f] dark:border-[#5c3434] dark:bg-[#2a1d1d] dark:text-[#e3a3a3]"
                : "border-[#a9c4b0] bg-[#f1f7f2] text-[#315c3b] dark:border-[#3d5b43] dark:bg-[#1b2620] dark:text-[#b9d8c0]"
            }`}
          >
            {error || message}
          </p>
        )}

        {tab === "friends" && (
          <div>
            {friends.length === 0 ? (
              <div className="py-8 text-center">
                <UserPlus size={22} className="mx-auto text-ink-300 dark:text-ink-600" strokeWidth={1.5} />
                <p className="mt-2 text-[11px] font-medium text-ink-600 dark:text-ink-300">No friends yet</p>
                <button
                  type="button"
                  onClick={() => setTab("find")}
                  className="focus-ring mt-2 text-[10px] font-medium text-navy-700 hover:underline dark:text-[#a9c4e2]"
                >
                  Find people
                </button>
              </div>
            ) : (
              <ul className="space-y-0.5">
                {friends.map((friend) => (
                  <li key={friend.id} className="flex items-center gap-2.5 rounded-[3px] px-2 py-2 hover:bg-ink-50 dark:hover:bg-ink-800">
                    <Avatar name={friend.displayName} url={friend.avatarUrl} size={32} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[11px] font-semibold text-ink-800 dark:text-ink-100">
                        {friend.displayName}
                      </div>
                      <div className="truncate text-[9px] text-ink-400">@{friend.username}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void startChat(friend.id)}
                      disabled={busy === `chat-${friend.id}`}
                      className="focus-ring flex items-center gap-1 rounded-[3px] border border-ink-200 px-2 py-1 text-[9px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
                    >
                      <MessageSquare size={11} /> Message
                    </button>
                    <button
                      type="button"
                      onClick={() => void act(`remove-${friend.id}`, { action: "remove", userId: friend.id }, "Friend removed.")}
                      disabled={busy === `remove-${friend.id}`}
                      className="focus-ring rounded-[3px] p-1.5 text-ink-400 hover:bg-ink-100 hover:text-[#a83232] dark:hover:bg-ink-700"
                      title="Remove friend"
                      aria-label="Remove friend"
                    >
                      <UserMinus size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === "requests" && (
          <div className="space-y-4">
            <section>
              <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
                Incoming
              </h3>
              {incoming.length === 0 ? (
                <p className="rounded-[3px] border border-[var(--line)] px-3 py-3 text-[10px] text-ink-400">
                  No incoming requests.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {incoming.map((request) => (
                    <li key={request.id} className="flex items-center gap-2.5 rounded-[3px] px-2 py-2">
                      <Avatar name={request.user.displayName} url={request.user.avatarUrl} size={30} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-semibold text-ink-800 dark:text-ink-100">
                          {request.user.displayName}
                        </div>
                        <div className="truncate text-[9px] text-ink-400">@{request.user.username}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void act(`accept-${request.id}`, { action: "accept", requestId: request.id }, "Friend request accepted.")}
                        disabled={busy === `accept-${request.id}`}
                        className="focus-ring flex items-center gap-1 rounded-[3px] bg-navy-900 px-2 py-1 text-[9px] font-medium text-white hover:bg-navy-800 dark:bg-navy-600"
                      >
                        <Check size={11} /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void act(`decline-${request.id}`, { action: "decline", requestId: request.id }, "Request declined.")}
                        disabled={busy === `decline-${request.id}`}
                        className="focus-ring rounded-[3px] border border-ink-200 p-1.5 text-ink-500 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
                        aria-label="Decline request"
                      >
                        <X size={12} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
                Sent
              </h3>
              {outgoing.length === 0 ? (
                <p className="rounded-[3px] border border-[var(--line)] px-3 py-3 text-[10px] text-ink-400">
                  No sent requests.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {outgoing.map((request) => (
                    <li key={request.id} className="flex items-center gap-2.5 rounded-[3px] px-2 py-2">
                      <Avatar name={request.user.displayName} url={request.user.avatarUrl} size={30} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-semibold text-ink-800 dark:text-ink-100">
                          {request.user.displayName}
                        </div>
                        <div className="truncate text-[9px] text-ink-400">Pending</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void act(`cancel-${request.id}`, { action: "cancel", requestId: request.id }, "Request cancelled.")}
                        disabled={busy === `cancel-${request.id}`}
                        className="focus-ring rounded-[3px] border border-ink-200 px-2 py-1 text-[9px] font-medium text-ink-500 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
                      >
                        Cancel
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {tab === "find" && (
          <div>
            <label className="relative block">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by username or display name"
                className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white py-2 pl-7 pr-2.5 text-[11px] text-ink-900 placeholder:text-ink-400 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
              />
            </label>
            <div className="mt-3">
              {searching ? (
                <div className="flex items-center justify-center gap-2 py-6 text-[10px] text-ink-400">
                  <Loader2 size={13} className="animate-spin" /> Searching
                </div>
              ) : query.trim().length < 2 ? (
                <p className="py-6 text-center text-[10px] text-ink-400">Enter at least 2 characters.</p>
              ) : results.length === 0 ? (
                <p className="py-6 text-center text-[10px] text-ink-400">No people found.</p>
              ) : (
                <ul className="space-y-0.5">
                  {results.map((user) => {
                    const isFriend = friendIds.has(user.id);
                    return (
                      <li key={user.id} className="flex items-center gap-2.5 rounded-[3px] px-2 py-2 hover:bg-ink-50 dark:hover:bg-ink-800">
                        <Avatar name={user.displayName} url={user.avatarUrl} size={30} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11px] font-semibold text-ink-800 dark:text-ink-100">
                            {user.displayName}
                          </div>
                          <div className="truncate text-[9px] text-ink-400">@{user.username}</div>
                        </div>
                        {isFriend ? (
                          <button
                            type="button"
                            onClick={() => void startChat(user.id)}
                            className="focus-ring flex items-center gap-1 rounded-[3px] border border-ink-200 px-2 py-1 text-[9px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
                          >
                            <MessageSquare size={11} /> Message
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void act(`add-${user.id}`, { action: "request", userId: user.id }, "Friend request sent.")}
                            disabled={busy === `add-${user.id}`}
                            className="focus-ring flex items-center gap-1 rounded-[3px] bg-navy-900 px-2 py-1 text-[9px] font-medium text-white hover:bg-navy-800 disabled:opacity-60 dark:bg-navy-600"
                          >
                            <UserPlus size={11} /> Add friend
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
