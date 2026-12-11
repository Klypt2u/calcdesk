import { AlertCircle, Check, HelpCircle, ThumbsUp } from "lucide-react";

export const REACTION_OPTIONS = [
  { key: "like", label: "Like" },
  { key: "agree", label: "Agree" },
  { key: "question", label: "Question" },
  { key: "important", label: "Important" },
] as const;

export type ReactionKey = (typeof REACTION_OPTIONS)[number]["key"];

export function reactionLabel(key: string): string {
  return REACTION_OPTIONS.find((option) => option.key === key)?.label ?? "Reaction";
}

export default function ReactionIcon({ reaction, size = 12 }: { reaction: string; size?: number }) {
  if (reaction === "agree") return <Check size={size} strokeWidth={2.2} />;
  if (reaction === "question") return <HelpCircle size={size} strokeWidth={2} />;
  if (reaction === "important") return <AlertCircle size={size} strokeWidth={2} />;
  return <ThumbsUp size={size} strokeWidth={2} />;
}
