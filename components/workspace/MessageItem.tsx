"use client";

import { useState } from "react";
import { Flag, Pencil, Reply, ThumbsUp, Trash2 } from "lucide-react";
import type { Message } from "@/lib/types";
import { formatTime } from "@/lib/workspace-utils";
import Avatar from "./Avatar";
import ReactionIcon, { REACTION_OPTIONS, reactionLabel } from "./ReactionIcon";

type MessageItemProps = {
  message: Message;
  own: boolean;
  isGroup: boolean;
  showSender: boolean;
  canModerate: boolean;
  readLabel: string | null;
  onReply: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
  onReact: (message: Message, reaction: string) => void;
  onReport: (message: Message) => void;
};

export default function MessageItem({
  message,
  own,
  isGroup,
  showSender,
  canModerate,
  readLabel,
  onReply,
  onEdit,
  onDelete,
  onReact,
  onReport,
}: MessageItemProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const deleted = Boolean(message.deletedAt);

  const groupedReactions = new Map<string, number>();
  for (const reaction of message.reactions) {
    groupedReactions.set(reaction.reaction, (groupedReactions.get(reaction.reaction) ?? 0) + 1);
  }

  return (
    <div className={`group flex gap-2 ${own ? "justify-end" : "justify-start"}`}>
      {!own && (
        <div className="w-7 shrink-0 pt-0.5">
          {showSender && (
            <Avatar name={message.senderName} url={message.senderAvatarUrl} size={28} />
          )}
        </div>
      )}

      <div className={`flex max-w-[82%] flex-col ${own ? "items-end" : "items-start"} sm:max-w-[72%]`}>
        {!own && isGroup && showSender && (
          <div className="mb-0.5 flex items-center gap-1.5 px-0.5">
            <span className="text-[10px] font-semibold text-ink-700 dark:text-ink-200">{message.senderName}</span>
            <span className="text-[9px] text-ink-400 dark:text-ink-500">@{message.senderUsername}</span>
          </div>
        )}

        <div
          className={`relative rounded-[4px] px-3 py-2 ${
            own
              ? "bg-navy-900 text-white dark:bg-navy-700"
              : "border border-[var(--line)] bg-[var(--panel-muted)] text-ink-900 dark:text-ink-100"
          }`}
        >
          {message.replyTo && (
            <div
              className={`mb-1.5 rounded-[2px] border-l-2 px-2 py-1 text-[10px] leading-4 ${
                own
                  ? "border-white/40 bg-white/10 text-white/80"
                  : "border-navy-400 bg-black/[0.035] text-ink-500 dark:bg-white/5 dark:text-ink-400"
              }`}
            >
              <span className="block font-medium">{message.replyTo.senderName}</span>
              <span className="line-clamp-2 block">{message.replyTo.content}</span>
            </div>
          )}

          {deleted ? (
            <p className={`text-[12px] italic ${own ? "text-white/60" : "text-ink-400 dark:text-ink-500"}`}>
              This message was deleted
            </p>
          ) : (
            <p className="whitespace-pre-wrap break-words text-[12.5px] leading-[1.55]">{message.content}</p>
          )}

          <div
            className={`mt-1 flex items-center justify-end gap-1.5 text-[9px] ${
              own ? "text-white/55" : "text-ink-400 dark:text-ink-500"
            }`}
          >
            {message.editedAt && !deleted && <span>Edited</span>}
            <span>{formatTime(message.createdAt)}</span>
          </div>
        </div>

        {groupedReactions.size > 0 && (
          <div className={`mt-1 flex flex-wrap gap-1 ${own ? "justify-end" : "justify-start"}`}>
            {[...groupedReactions.entries()].map(([reaction, count]) => (
              <button
                key={reaction}
                type="button"
                onClick={() => onReact(message, reaction)}
                title={`${reactionLabel(reaction)} · ${count}`}
                className="focus-ring flex items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--panel)] px-1.5 py-0.5 text-[9px] font-medium text-ink-600 hover:bg-ink-50 dark:text-ink-300 dark:hover:bg-ink-800"
              >
                <ReactionIcon reaction={reaction} size={10} />
                {count}
              </button>
            ))}
          </div>
        )}

        {readLabel && own && (
          <span className="mt-0.5 px-0.5 text-[9px] text-ink-400 dark:text-ink-500">{readLabel}</span>
        )}

        {!deleted && (
          <div
            className={`relative mt-0.5 flex items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 ${
              own ? "justify-end" : "justify-start"
            }`}
          >
            <button
              type="button"
              onClick={() => setPickerOpen((current) => !current)}
              className="focus-ring rounded-[2px] p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-ink-800 dark:hover:text-ink-200"
              title="React"
              aria-label="React to message"
            >
              <ThumbsUp size={11} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => onReply(message)}
              className="focus-ring rounded-[2px] p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-ink-800 dark:hover:text-ink-200"
              title="Reply"
              aria-label="Reply to message"
            >
              <Reply size={11} strokeWidth={1.8} />
            </button>
            {own && (
              <button
                type="button"
                onClick={() => onEdit(message)}
                className="focus-ring rounded-[2px] p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-ink-800 dark:hover:text-ink-200"
                title="Edit"
                aria-label="Edit message"
              >
                <Pencil size={11} strokeWidth={1.8} />
              </button>
            )}
            {(own || canModerate) && (
              <button
                type="button"
                onClick={() => onDelete(message)}
                className="focus-ring rounded-[2px] p-1 text-ink-400 hover:bg-ink-100 hover:text-[#a83232] dark:hover:bg-ink-800 dark:hover:text-[#e08c8c]"
                title="Delete"
                aria-label="Delete message"
              >
                <Trash2 size={11} strokeWidth={1.8} />
              </button>
            )}
            {!own && (
              <button
                type="button"
                onClick={() => onReport(message)}
                className="focus-ring rounded-[2px] p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700 dark:hover:bg-ink-800 dark:hover:text-ink-200"
                title="Report"
                aria-label="Report message"
              >
                <Flag size={11} strokeWidth={1.8} />
              </button>
            )}

            {pickerOpen && (
              <div
                className={`absolute bottom-6 z-20 flex gap-0.5 rounded-[4px] border border-[var(--line)] bg-[var(--panel)] p-1 shadow-panel ${
                  own ? "right-0" : "left-0"
                }`}
              >
                {REACTION_OPTIONS.map((option) => (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => {
                      onReact(message, option.key);
                      setPickerOpen(false);
                    }}
                    title={option.label}
                    aria-label={option.label}
                    className="focus-ring rounded-[3px] p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-ink-50"
                  >
                    <ReactionIcon reaction={option.key} size={14} />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
