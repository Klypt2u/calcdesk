"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  BellOff,
  Loader2,
  MessageSquare,
  PanelRight,
  Pin,
  Send,
  X,
} from "lucide-react";
import type { ConversationDetails, ConversationSummary, Message, Profile } from "@/lib/types";
import {
  conversationAvatar,
  conversationTitle,
  formatDateLabel,
  formatLastSeen,
} from "@/lib/workspace-utils";
import Avatar from "./Avatar";
import MessageItem from "./MessageItem";

type ChatPanelProps = {
  conversation: ConversationSummary;
  details: ConversationDetails | null;
  messages: Message[];
  profile: Profile;
  loading: boolean;
  hasMore: boolean;
  typingNames: string[];
  online: boolean;
  onBack: () => void;
  onOpenDetails: () => void;
  onLoadMore: () => void;
  onSend: (content: string, replyToId: string | null) => Promise<boolean>;
  onEdit: (messageId: string, content: string) => Promise<boolean>;
  onDelete: (message: Message) => void;
  onReact: (message: Message, reaction: string) => void;
  onReport: (message: Message) => void;
  onTyping: () => void;
  onTogglePin: () => void;
  onToggleMute: () => void;
};

export default function ChatPanel({
  conversation,
  details,
  messages,
  profile,
  loading,
  hasMore,
  typingNames,
  online,
  onBack,
  onOpenDetails,
  onLoadMore,
  onSend,
  onEdit,
  onDelete,
  onReact,
  onReport,
  onTyping,
  onTogglePin,
  onToggleMute,
}: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const title = conversationTitle(conversation, profile.id);
  const avatar = conversationAvatar(conversation, profile.id);
  const other = conversation.members.find((member) => member.userId !== profile.id);
  const canModerate = details?.me.role === "owner" || details?.me.role === "admin";

  useEffect(() => {
    setDraft("");
    setReplyTo(null);
    setEditing(null);
    stickToBottom.current = true;
    const timer = window.setTimeout(() => {
      const element = scrollRef.current;
      if (element) element.scrollTop = element.scrollHeight;
    }, 30);
    return () => window.clearTimeout(timer);
  }, [conversation.id]);

  useEffect(() => {
    if (!stickToBottom.current) return;
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages.length, typingNames.length]);

  useEffect(() => {
    if (!editing) return;
    setDraft(editing.content);
    textareaRef.current?.focus();
  }, [editing]);

  useEffect(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 120)}px`;
  }, [draft]);

  const lastOwnMessageId = useMemo(() => {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index].senderId === profile.id && !messages[index].deletedAt) return messages[index].id;
    }
    return null;
  }, [messages, profile.id]);

  const readLabelFor = (message: Message): string | null => {
    if (message.id !== lastOwnMessageId || !details) return null;
    const others = details.members.filter((member) => member.userId !== profile.id);
    const readers = others.filter(
      (member) => member.lastReadAt && new Date(member.lastReadAt) >= new Date(message.createdAt),
    ).length;
    if (conversation.type === "group") {
      return readers > 0 ? `Read by ${readers}` : "Delivered";
    }
    return readers > 0 ? "Read" : "Delivered";
  };

  const submit = async () => {
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      if (editing) {
        const ok = await onEdit(editing.id, content);
        if (ok) {
          setEditing(null);
          setDraft("");
        }
      } else {
        const ok = await onSend(content, replyTo?.id ?? null);
        if (ok) {
          setDraft("");
          setReplyTo(null);
        }
      }
    } finally {
      setSending(false);
    }
  };

  const statusText =
    conversation.type === "group"
      ? `${details?.members.length ?? conversation.members.length} members`
      : online
        ? "Online"
        : formatLastSeen(other?.lastSeenAt ?? null);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--panel)]">
      <div className="flex h-14 shrink-0 items-center gap-2 border-b border-[var(--line)] px-2 sm:px-3">
        <button
          type="button"
          onClick={onBack}
          className="focus-ring rounded-[3px] p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100 lg:hidden"
          aria-label="Back to conversations"
        >
          <ArrowLeft size={17} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          onClick={onOpenDetails}
          className="focus-ring flex min-w-0 flex-1 items-center gap-2.5 rounded-[3px] px-1 py-1 text-left hover:bg-ink-50 dark:hover:bg-ink-800/60"
        >
          <span className="relative shrink-0">
            <Avatar name={avatar.name} url={avatar.url} size={34} square={conversation.type === "group"} />
            {conversation.type === "direct" && online && (
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--panel)] bg-[#4d7c5b]" />
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[12px] font-semibold text-ink-900 dark:text-ink-50">{title}</span>
            <span className={`block truncate text-[9px] ${online ? "text-[#4d7c5b] dark:text-[#8fbd99]" : "text-ink-400 dark:text-ink-500"}`}>
              {statusText}
            </span>
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={onTogglePin}
            className={`focus-ring rounded-[3px] p-2 hover:bg-ink-100 dark:hover:bg-ink-800 ${
              details?.me.pinned ? "text-navy-800 dark:text-[#a9c4e2]" : "text-ink-400 hover:text-ink-700 dark:hover:text-ink-200"
            }`}
            title={details?.me.pinned ? "Unpin conversation" : "Pin conversation"}
            aria-label={details?.me.pinned ? "Unpin conversation" : "Pin conversation"}
          >
            <Pin size={15} strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className={`focus-ring rounded-[3px] p-2 hover:bg-ink-100 dark:hover:bg-ink-800 ${
              details?.me.muted ? "text-navy-800 dark:text-[#a9c4e2]" : "text-ink-400 hover:text-ink-700 dark:hover:text-ink-200"
            }`}
            title={details?.me.muted ? "Unmute conversation" : "Mute conversation"}
            aria-label={details?.me.muted ? "Unmute conversation" : "Mute conversation"}
          >
            {details?.me.muted ? <BellOff size={15} strokeWidth={1.8} /> : <Bell size={15} strokeWidth={1.8} />}
          </button>
          <button
            type="button"
            onClick={onOpenDetails}
            className="focus-ring rounded-[3px] p-2 text-ink-400 hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-ink-800 dark:hover:text-ink-200"
            title="Conversation details"
            aria-label="Conversation details"
          >
            <PanelRight size={15} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={() => {
          const element = scrollRef.current;
          if (!element) return;
          stickToBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 90;
        }}
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto bg-[var(--panel)] px-2.5 py-3 sm:px-4"
      >
        {hasMore && (
          <div className="mb-3 text-center">
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loading}
              className="focus-ring rounded-[3px] border border-[var(--line)] px-2.5 py-1 text-[10px] font-medium text-ink-500 hover:bg-ink-50 disabled:opacity-60 dark:text-ink-400 dark:hover:bg-ink-800"
            >
              {loading ? "Loading" : "Load earlier messages"}
            </button>
          </div>
        )}

        {loading && messages.length === 0 ? (
          <div className="flex h-full items-center justify-center gap-2 text-[11px] text-ink-400">
            <Loader2 size={14} className="animate-spin" />
            Loading messages
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line)] text-ink-400">
              <MessageSquare size={18} strokeWidth={1.6} />
            </div>
            <p className="mt-3 text-[12px] font-semibold text-ink-700 dark:text-ink-200">
              Start the conversation
            </p>
            <p className="mt-1 max-w-[260px] text-[10px] leading-4 text-ink-400 dark:text-ink-500">
              Messages are stored in your private workspace and synchronized across your devices.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {messages.map((message, index) => {
              const previous = messages[index - 1];
              const date = new Date(message.createdAt);
              const previousDate = previous ? new Date(previous.createdAt) : null;
              const showDate =
                !previousDate || date.toDateString() !== previousDate.toDateString();
              const showSender =
                !previous ||
                previous.senderId !== message.senderId ||
                date.getTime() - new Date(previous.createdAt).getTime() > 5 * 60_000;
              return (
                <div key={message.id}>
                  {showDate && (
                    <div className="my-3 flex items-center gap-2">
                      <span className="h-px flex-1 bg-[var(--line)]" />
                      <span className="text-[9px] font-medium uppercase tracking-wide text-ink-400 dark:text-ink-500">
                        {formatDateLabel(message.createdAt)}
                      </span>
                      <span className="h-px flex-1 bg-[var(--line)]" />
                    </div>
                  )}
                  <MessageItem
                    message={message}
                    own={message.senderId === profile.id}
                    isGroup={conversation.type === "group"}
                    showSender={showSender}
                    canModerate={Boolean(canModerate)}
                    readLabel={readLabelFor(message)}
                    onReply={(target) => {
                      setReplyTo(target);
                      setEditing(null);
                      textareaRef.current?.focus();
                    }}
                    onEdit={(target) => {
                      setEditing(target);
                      setReplyTo(null);
                    }}
                    onDelete={onDelete}
                    onReact={onReact}
                    onReport={onReport}
                  />
                </div>
              );
            })}
          </div>
        )}

        {typingNames.length > 0 && (
          <p className="mt-2 px-1 text-[10px] italic text-ink-400 dark:text-ink-500">
            {typingNames.length === 1
              ? `${typingNames[0]} is typing`
              : `${typingNames.slice(0, 2).join(", ")} are typing`}
          </p>
        )}
      </div>

      <div className="shrink-0 border-t border-[var(--line)] bg-[var(--panel)] p-2 sm:p-2.5">
        {replyTo && (
          <div className="mb-1.5 flex items-start gap-2 rounded-[3px] border-l-2 border-navy-500 bg-[var(--panel-muted)] px-2 py-1.5">
            <div className="min-w-0 flex-1">
              <div className="text-[9px] font-semibold text-ink-600 dark:text-ink-300">
                Replying to {replyTo.senderName}
              </div>
              <div className="truncate text-[10px] text-ink-400 dark:text-ink-500">{replyTo.content}</div>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="focus-ring rounded-[2px] p-0.5 text-ink-400 hover:text-ink-700 dark:hover:text-ink-200"
              aria-label="Cancel reply"
            >
              <X size={12} />
            </button>
          </div>
        )}
        {editing && (
          <div className="mb-1.5 flex items-center gap-2 rounded-[3px] border-l-2 border-[#8a5a3a] bg-[var(--panel-muted)] px-2 py-1.5">
            <div className="min-w-0 flex-1">
              <div className="text-[9px] font-semibold text-ink-600 dark:text-ink-300">Editing message</div>
              <div className="truncate text-[10px] text-ink-400 dark:text-ink-500">{editing.content}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setDraft("");
              }}
              className="focus-ring rounded-[2px] p-0.5 text-ink-400 hover:text-ink-700 dark:hover:text-ink-200"
              aria-label="Cancel edit"
            >
              <X size={12} />
            </button>
          </div>
        )}

        <div className="flex items-end gap-1.5">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              if (!editing) onTyping();
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void submit();
              }
              if (event.key === "Escape") {
                setReplyTo(null);
                setEditing(null);
                setDraft("");
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder={editing ? "Edit message" : "Write a message"}
            aria-label="Message"
            className="focus-ring max-h-[120px] min-h-[38px] flex-1 resize-none rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-[12px] leading-5 text-ink-900 placeholder:text-ink-400 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100 dark:placeholder:text-ink-500"
          />
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!draft.trim() || sending}
            className="focus-ring flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[3px] bg-navy-900 text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-navy-600 dark:hover:bg-navy-500"
            aria-label={editing ? "Save edit" : "Send message"}
            title={editing ? "Save edit" : "Send message"}
          >
            {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} strokeWidth={1.9} />}
          </button>
        </div>
        <div className="mt-1 flex items-center justify-between px-0.5 text-[9px] text-ink-400 dark:text-ink-500">
          <span>Enter to send · Shift+Enter for a new line</span>
          {draft.length > 3500 && <span>{draft.length}/4000</span>}
        </div>
      </div>
    </div>
  );
}
