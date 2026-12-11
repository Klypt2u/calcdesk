"use client";

import { useMemo } from "react";
import { BellOff, Pin, Search, Settings, SquarePen, Users } from "lucide-react";
import type { ConversationSummary, Profile } from "@/lib/types";
import { conversationAvatar, conversationTitle, formatRelativeTime } from "@/lib/workspace-utils";
import Avatar from "./Avatar";

type ConversationListProps = {
  conversations: ConversationSummary[];
  activeId: string | null;
  profile: Profile;
  search: string;
  onSearch: (value: string) => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onContacts: () => void;
  onSettings: () => void;
  requestCount: number;
  loading: boolean;
  isOnline: (userId: string) => boolean;
};

export default function ConversationList({
  conversations,
  activeId,
  profile,
  search,
  onSearch,
  onSelect,
  onNew,
  onContacts,
  onSettings,
  requestCount,
  loading,
  isOnline,
}: ConversationListProps) {
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return conversations;
    return conversations.filter((conversation) => {
      const title = conversationTitle(conversation, profile.id).toLowerCase();
      const memberMatch = conversation.members.some(
        (member) =>
          member.username.toLowerCase().includes(term) ||
          member.displayName.toLowerCase().includes(term),
      );
      const messageMatch = (conversation.lastMessage ?? "").toLowerCase().includes(term);
      return title.includes(term) || memberMatch || messageMatch;
    });
  }, [conversations, search, profile.id]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--panel)]">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--line)] px-3">
        <div>
          <h1 className="text-[13px] font-semibold text-ink-900 dark:text-ink-50">Messages</h1>
          <p className="text-[10px] text-ink-400 dark:text-ink-500">
            {conversations.reduce((sum, item) => sum + item.unreadCount, 0)} unread
          </p>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onContacts}
            className="focus-ring relative rounded-[3px] p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
            title="Contacts and requests"
            aria-label="Contacts and requests"
          >
            <Users size={16} strokeWidth={1.8} />
            {requestCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-navy-800 px-0.5 text-[8px] font-semibold text-white dark:bg-navy-500">
                {requestCount > 9 ? "9+" : requestCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onNew}
            className="focus-ring rounded-[3px] p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
            title="New conversation"
            aria-label="New conversation"
          >
            <SquarePen size={16} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div className="shrink-0 px-2.5 py-2">
        <label className="relative block">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-400" />
          <input
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search conversations"
            aria-label="Search conversations"
            className="focus-ring w-full rounded-[3px] border border-ink-200 bg-[var(--panel-muted)] py-1.5 pl-7 pr-2.5 text-[11px] text-ink-800 placeholder:text-ink-400 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100 dark:placeholder:text-ink-500"
          />
        </label>
      </div>

      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-1.5 pb-2">
        {loading && conversations.length === 0 ? (
          <div className="space-y-2 p-2">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="flex animate-pulse items-center gap-2.5 rounded-[3px] p-2">
                <div className="h-8 w-8 rounded-full bg-ink-100 dark:bg-ink-800" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-2 w-24 rounded bg-ink-100 dark:bg-ink-800" />
                  <div className="h-2 w-36 rounded bg-ink-100 dark:bg-ink-800" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-[11px] font-medium text-ink-600 dark:text-ink-300">
              {search ? "No conversations match" : "No conversations yet"}
            </p>
            <p className="mt-1 text-[10px] leading-4 text-ink-400 dark:text-ink-500">
              {search ? "Try another search." : "Start a direct message or create a group."}
            </p>
            {!search && (
              <button
                type="button"
                onClick={onNew}
                className="focus-ring mt-3 rounded-[3px] border border-ink-200 px-2.5 py-1.5 text-[10px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
              >
                New conversation
              </button>
            )}
          </div>
        ) : (
          <ul className="space-y-0.5">
            {filtered.map((conversation) => {
              const title = conversationTitle(conversation, profile.id);
              const avatar = conversationAvatar(conversation, profile.id);
              const other = conversation.members.find((member) => member.userId !== profile.id);
              const active = conversation.id === activeId;
              const preview = conversation.lastMessageDeleted
                ? "Message deleted"
                : conversation.lastMessage
                  ? `${conversation.lastMessageSenderId === profile.id ? "You: " : ""}${conversation.lastMessage}`
                  : "No messages yet";
              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(conversation.id)}
                    className={`focus-ring flex w-full items-center gap-2.5 rounded-[3px] px-2 py-2 text-left ${
                      active
                        ? "bg-navy-50 dark:bg-ink-800"
                        : "hover:bg-ink-50 dark:hover:bg-ink-800/60"
                    }`}
                  >
                    <span className="relative shrink-0">
                      <Avatar name={avatar.name} url={avatar.url} size={34} square={conversation.type === "group"} />
                      {conversation.type === "direct" && other && isOnline(other.userId) && (
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--panel)] bg-[#4d7c5b]" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1">
                        <span className="truncate text-[12px] font-semibold text-ink-900 dark:text-ink-50">
                          {title}
                        </span>
                        {conversation.pinned && <Pin size={10} className="shrink-0 text-ink-400" />}
                        {conversation.muted && <BellOff size={10} className="shrink-0 text-ink-400" />}
                        <span className="ml-auto shrink-0 text-[9px] text-ink-400 dark:text-ink-500">
                          {formatRelativeTime(conversation.lastMessageAt ?? conversation.updatedAt)}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5">
                        <span className="truncate text-[10px] leading-4 text-ink-500 dark:text-ink-400">
                          {preview}
                        </span>
                        {conversation.unreadCount > 0 && (
                          <span className="ml-auto flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-navy-800 px-1 text-[8px] font-semibold text-white dark:bg-navy-500">
                            {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-[var(--line)] p-2">
        <button
          type="button"
          onClick={onSettings}
          className="focus-ring flex w-full items-center gap-2.5 rounded-[3px] px-1.5 py-1.5 text-left hover:bg-ink-50 dark:hover:bg-ink-800"
        >
          <Avatar name={profile.displayName} url={profile.avatarUrl} size={30} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] font-semibold text-ink-800 dark:text-ink-100">
              {profile.displayName}
            </span>
            <span className="block truncate text-[9px] text-ink-400 dark:text-ink-500">@{profile.username}</span>
          </span>
          <Settings size={14} className="text-ink-400" />
        </button>
      </div>
    </div>
  );
}
