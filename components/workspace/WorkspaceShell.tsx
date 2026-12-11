"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Calculator,
  Loader2,
  LockKeyhole,
  MessageSquare,
  Plus,
} from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import type {
  ConversationDetails,
  ConversationSummary,
  FriendRequestSummary,
  FriendSummary,
  Message,
  Preferences,
  Profile,
} from "@/lib/types";
import { apiRequest, WorkspaceApiError } from "@/lib/workspace-api";
import { mergeMessages } from "@/lib/workspace-utils";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import BrandMark from "@/components/BrandMark";
import Avatar from "./Avatar";
import ChatPanel from "./ChatPanel";
import ContactsDialog from "./ContactsDialog";
import ConversationDetailsPanel from "./ConversationDetails";
import ConversationList from "./ConversationList";
import Modal from "./Modal";
import NewConversationDialog from "./NewConversationDialog";
import ReportDialog from "./ReportDialog";
import Toast from "./Toast";
import WorkspaceSettingsDialog from "./WorkspaceSettingsDialog";

type WorkspaceShellProps = {
  status: { profile: Profile; preferences: Preferences; email: string };
  onLock: () => void;
  onSessionExpired: () => void;
  onProfileChange: (profile: Profile) => void;
  onPreferencesChange: (preferences: Preferences) => void;
  onSignOut: () => void;
};

type MessagesResponse = {
  messages: Message[];
  hasMore: boolean;
  nextBefore: string | null;
};

type FriendsResponse = {
  friends: FriendSummary[];
  incoming: FriendRequestSummary[];
  outgoing: FriendRequestSummary[];
};

type ReportTarget = { user: FriendSummary; messageId?: string };

export default function WorkspaceShell({
  status,
  onLock,
  onSessionExpired,
  onProfileChange,
  onPreferencesChange,
  onSignOut,
}: WorkspaceShellProps) {
  const { profile, preferences } = status;
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [details, setDetails] = useState<ConversationDetails | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [search, setSearch] = useState("");
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [incoming, setIncoming] = useState<FriendRequestSummary[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequestSummary[]>([]);
  const [online, setOnline] = useState<Record<string, string>>({});
  const [typing, setTyping] = useState<Record<string, { name: string; until: number }>>({});
  const [showNew, setShowNew] = useState(false);
  const [showContacts, setShowContacts] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Message | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "error" | "success" } | null>(null);
  const roomChannelRef = useRef<RealtimeChannel | null>(null);
  const lastTypingSent = useRef(0);
  const lastRead = useRef<Record<string, string>>({});

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) ?? null,
    [conversations, activeId],
  );

  const friendIds = useMemo(() => new Set(friends.map((friend) => friend.id)), [friends]);

  const handleError = useCallback(
    (error: unknown) => {
      if (error instanceof WorkspaceApiError && (error.status === 401 || error.status === 423)) {
        onSessionExpired();
        return;
      }
      setToast({
        message: error instanceof WorkspaceApiError ? error.message : "The request could not be completed.",
        tone: "error",
      });
    },
    [onSessionExpired],
  );

  const sendBroadcast = useCallback((event: string, payload: Record<string, unknown>) => {
    void roomChannelRef.current?.send({ type: "broadcast", event, payload });
  }, []);

  const markRead = useCallback(
    async (conversationId: string, messageId: string | null) => {
      if (!messageId || lastRead.current[conversationId] === messageId) return;
      lastRead.current[conversationId] = messageId;
      try {
        await apiRequest(`/api/conversations/${conversationId}/read`, {
          method: "POST",
          body: JSON.stringify({ messageId }),
        });
        setConversations((current) =>
          current.map((conversation) =>
            conversation.id === conversationId
              ? { ...conversation, unreadCount: 0, lastReadAt: new Date().toISOString() }
              : conversation,
          ),
        );
        sendBroadcast("read", { conversationId });
      } catch {
        // Read receipts are non-critical.
      }
    },
    [sendBroadcast],
  );

  const loadConversations = useCallback(async () => {
    try {
      const data = await apiRequest<{ conversations: ConversationSummary[] }>("/api/conversations");
      setConversations(data.conversations);
      return data.conversations;
    } catch (error) {
      handleError(error);
      return [];
    } finally {
      setLoadingList(false);
    }
  }, [handleError]);

  const loadFriends = useCallback(async () => {
    try {
      const data = await apiRequest<FriendsResponse>("/api/friends");
      setFriends(data.friends);
      setIncoming(data.incoming);
      setOutgoing(data.outgoing);
    } catch (error) {
      handleError(error);
    }
  }, [handleError]);

  const fetchMessages = useCallback(async (conversationId: string, before?: string | null) => {
    const query = before ? `?before=${encodeURIComponent(before)}&limit=30` : "?limit=30";
    return apiRequest<MessagesResponse>(`/api/conversations/${conversationId}/messages${query}`);
  }, []);

  const refreshDetails = useCallback(async () => {
    if (!activeId) return;
    try {
      const data = await apiRequest<ConversationDetails>(`/api/conversations/${activeId}`);
      setDetails(data);
    } catch (error) {
      handleError(error);
    }
  }, [activeId, handleError]);

  const refreshActive = useCallback(async () => {
    if (!activeId) return;
    try {
      const data = await fetchMessages(activeId);
      setMessages((current) => mergeMessages(current, data.messages));
      const last = data.messages[data.messages.length - 1];
      if (last) void markRead(activeId, last.id);
    } catch (error) {
      handleError(error);
    }
  }, [activeId, fetchMessages, markRead, handleError]);

  useEffect(() => {
    void loadConversations();
    void loadFriends();
  }, [loadConversations, loadFriends]);

  useEffect(() => {
    if (activeId || conversations.length === 0) return;
    if (window.matchMedia("(min-width: 1024px)").matches) {
      setActiveId(conversations[0].id);
    }
  }, [activeId, conversations]);

  useEffect(() => {
    if (!activeId || loadingList || conversations.length === 0) return;
    if (!conversations.some((conversation) => conversation.id === activeId)) {
      setActiveId(null);
      setShowDetails(false);
    }
  }, [activeId, conversations, loadingList]);

  useEffect(() => {
    if (!activeId) {
      setDetails(null);
      setMessages([]);
      setHasMore(false);
      setNextBefore(null);
      return;
    }
    let cancelled = false;
    setLoadingChat(true);
    setDetails(null);
    setMessages([]);
    setHasMore(false);
    setNextBefore(null);
    setShowDetails(false);
    (async () => {
      try {
        const [conversationDetails, messageData] = await Promise.all([
          apiRequest<ConversationDetails>(`/api/conversations/${activeId}`),
          fetchMessages(activeId),
        ]);
        if (cancelled) return;
        setDetails(conversationDetails);
        setMessages(messageData.messages);
        setHasMore(messageData.hasMore);
        setNextBefore(messageData.nextBefore);
        const last = messageData.messages[messageData.messages.length - 1];
        if (last) void markRead(activeId, last.id);
      } catch (error) {
        if (!cancelled) handleError(error);
      } finally {
        if (!cancelled) setLoadingChat(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeId, fetchMessages, markRead, handleError]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadConversations();
    }, 25_000);
    const onFocus = () => void loadConversations();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadConversations]);

  useEffect(() => {
    if (!activeId) return;
    let supabase: ReturnType<typeof getSupabaseBrowserClient> | null = null;
    let channel: RealtimeChannel | null = null;
    try {
      supabase = getSupabaseBrowserClient();
      channel = supabase.channel(`room:${activeId}`, { config: { private: true } });
      channel.on("broadcast", { event: "message_created" }, (event) => {
        const payload = event.payload as { senderId?: string; preview?: string };
        if (payload.senderId && payload.senderId !== profile.id) {
          if (preferences.notificationSound) {
            try {
              const AudioContextClass = window.AudioContext;
              const context = new AudioContextClass();
              const oscillator = context.createOscillator();
              const gain = context.createGain();
              oscillator.frequency.value = 620;
              gain.gain.value = 0.035;
              oscillator.connect(gain);
              gain.connect(context.destination);
              oscillator.start();
              oscillator.stop(context.currentTime + 0.08);
            } catch {
              // Audio is optional and may be blocked by the browser.
            }
          }
          if (
            preferences.notificationsEnabled &&
            document.hidden &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            new Notification("CalcDesk", {
              body: preferences.messagePreviews ? payload.preview || "New message" : "New message",
            });
          }
        }
        void refreshActive();
        void loadConversations();
      });
      channel.on("broadcast", { event: "message_updated" }, () => void refreshActive());
      channel.on("broadcast", { event: "message_deleted" }, () => void refreshActive());
      channel.on("broadcast", { event: "reaction" }, () => void refreshActive());
      channel.on("broadcast", { event: "read" }, () => void refreshDetails());
      channel.on("broadcast", { event: "typing" }, (event) => {
        const payload = event.payload as { userId?: string; name?: string };
        if (!payload.userId || payload.userId === profile.id) return;
        setTyping((current) => ({
          ...current,
          [payload.userId as string]: {
            name: payload.name || "Someone",
            until: Date.now() + 3500,
          },
        }));
      });
      channel.subscribe();
      roomChannelRef.current = channel;
    } catch {
      // Realtime is an enhancement. The API remains the source of truth.
    }
    return () => {
      roomChannelRef.current = null;
      if (supabase && channel) void supabase.removeChannel(channel);
    };
  }, [
    activeId,
    profile.id,
    preferences.notificationSound,
    preferences.notificationsEnabled,
    preferences.messagePreviews,
    refreshActive,
    refreshDetails,
    loadConversations,
  ]);

  useEffect(() => {
    let supabase: ReturnType<typeof getSupabaseBrowserClient> | null = null;
    let channel: RealtimeChannel | null = null;
    try {
      supabase = getSupabaseBrowserClient();
      channel = supabase.channel("workspace:online", {
        config: { private: true, presence: { key: profile.id } },
      });
      channel.on("presence", { event: "sync" }, () => {
        if (!channel) return;
        const state = channel.presenceState() as Record<
          string,
          Array<{ userId?: string; visibility?: string }>
        >;
        const next: Record<string, string> = {};
        for (const entries of Object.values(state)) {
          for (const entry of entries) {
            if (entry.userId) next[entry.userId] = entry.visibility ?? "everyone";
          }
        }
        setOnline(next);
      });
      channel.subscribe(async (status) => {
        if (status === "SUBSCRIBED" && preferences.onlineVisibility !== "nobody") {
          await channel?.track({
            userId: profile.id,
            visibility: preferences.onlineVisibility,
            onlineAt: new Date().toISOString(),
          });
        }
      });
    } catch {
      // Presence is optional.
    }
    return () => {
      if (supabase && channel) void supabase.removeChannel(channel);
    };
  }, [profile.id, preferences.onlineVisibility]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setTyping((current) => {
        const now = Date.now();
        const next = Object.fromEntries(
          Object.entries(current).filter(([, value]) => value.until > now),
        );
        return Object.keys(next).length === Object.keys(current).length ? current : next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  const totalUnread = conversations.reduce((sum, conversation) => sum + conversation.unreadCount, 0);
  useEffect(() => {
    document.title = totalUnread > 0 ? `(${totalUnread}) Workspace — CalcDesk` : "Workspace — CalcDesk";
    return () => {
      document.title = "CalcDesk — Scientific Calculator";
    };
  }, [totalUnread]);

  const isOnline = (userId: string) => {
    const visibility = online[userId];
    if (!visibility) return false;
    if (visibility === "everyone") return true;
    if (visibility === "contacts") return friendIds.has(userId);
    return false;
  };

  const typingNames = Object.entries(typing)
    .filter(([userId, value]) => userId !== profile.id && value.until > Date.now())
    .map(([, value]) => value.name);

  const loadMore = async () => {
    if (!activeId || !nextBefore || loadingMore) return;
    setLoadingMore(true);
    try {
      const data = await fetchMessages(activeId, nextBefore);
      setMessages((current) => mergeMessages(data.messages, current));
      setHasMore(data.hasMore);
      setNextBefore(data.nextBefore);
    } catch (error) {
      handleError(error);
    } finally {
      setLoadingMore(false);
    }
  };

  const sendMessage = async (content: string, replyToId: string | null): Promise<boolean> => {
    if (!activeId) return false;
    try {
      const data = await apiRequest<{ message: Message }>(
        `/api/conversations/${activeId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ content, replyToId }),
        },
      );
      setMessages((current) => mergeMessages(current, [data.message]));
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === activeId
            ? {
                ...conversation,
                lastMessage: data.message.content,
                lastMessageAt: data.message.createdAt,
                lastMessageSenderId: profile.id,
                lastMessageDeleted: false,
                updatedAt: data.message.createdAt,
              }
            : conversation,
        ),
      );
      sendBroadcast("message_created", {
        id: data.message.id,
        senderId: profile.id,
        preview: data.message.content.slice(0, 120),
      });
      void loadConversations();
      return true;
    } catch (error) {
      handleError(error);
      return false;
    }
  };

  const editMessage = async (messageId: string, content: string): Promise<boolean> => {
    try {
      const data = await apiRequest<{ message: { id: string; content: string; edited_at: string } }>(
        `/api/messages/${messageId}`,
        { method: "PATCH", body: JSON.stringify({ content }) },
      );
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId
            ? { ...message, content: data.message.content, editedAt: data.message.edited_at }
            : message,
        ),
      );
      sendBroadcast("message_updated", { id: messageId });
      return true;
    } catch (error) {
      handleError(error);
      return false;
    }
  };

  const performDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/messages/${deleteTarget.id}`, { method: "DELETE" });
      setMessages((current) =>
        current.map((message) =>
          message.id === deleteTarget.id
            ? {
                ...message,
                content: "",
                deletedAt: new Date().toISOString(),
                replyTo: null,
                reactions: [],
              }
            : message,
        ),
      );
      sendBroadcast("message_deleted", { id: deleteTarget.id });
      setDeleteTarget(null);
    } catch (error) {
      handleError(error);
    } finally {
      setDeleting(false);
    }
  };

  const reactToMessage = async (message: Message, reaction: string) => {
    try {
      await apiRequest(`/api/messages/${message.id}/reactions`, {
        method: "POST",
        body: JSON.stringify({ reaction }),
      });
      sendBroadcast("reaction", { id: message.id });
      await refreshActive();
    } catch (error) {
      handleError(error);
    }
  };

  const togglePreference = async (field: "pinned" | "muted") => {
    if (!activeId || !details) return;
    try {
      await apiRequest(`/api/conversations/${activeId}/preferences`, {
        method: "PATCH",
        body: JSON.stringify({ [field]: !details.me[field] }),
      });
      setDetails((current) =>
        current ? { ...current, me: { ...current.me, [field]: !current.me[field] } } : current,
      );
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === activeId ? { ...conversation, [field]: !conversation[field] } : conversation,
        ),
      );
    } catch (error) {
      handleError(error);
    }
  };

  const createDirect = async (userId: string): Promise<boolean> => {
    try {
      const data = await apiRequest<{ id: string }>("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ type: "direct", userId }),
      });
      await loadConversations();
      setActiveId(data.id);
      return true;
    } catch (error) {
      handleError(error);
      return false;
    }
  };

  const createGroup = async (name: string, memberIds: string[]): Promise<boolean> => {
    try {
      const data = await apiRequest<{ id: string }>("/api/conversations", {
        method: "POST",
        body: JSON.stringify({ type: "group", name, memberIds }),
      });
      await loadConversations();
      setActiveId(data.id);
      return true;
    } catch (error) {
      handleError(error);
      return false;
    }
  };

  const onConversationUpdated = async () => {
    await Promise.all([refreshDetails(), loadConversations()]);
  };

  const onLeft = async () => {
    setActiveId(null);
    setShowDetails(false);
    setDetails(null);
    setMessages([]);
    await loadConversations();
  };

  const onBlocked = async () => {
    setToast({ message: "User blocked.", tone: "success" });
    setActiveId(null);
    setShowDetails(false);
    await Promise.all([loadConversations(), loadFriends()]);
  };

  const openMessageReport = (message: Message) => {
    setReportTarget({
      user: {
        id: message.senderId,
        username: message.senderUsername,
        displayName: message.senderName,
        avatarUrl: message.senderAvatarUrl,
        bio: "",
        lastSeenAt: null,
      },
      messageId: message.id,
    });
  };

  const onTyping = () => {
    if (!activeId) return;
    const now = Date.now();
    if (now - lastTypingSent.current < 1800) return;
    lastTypingSent.current = now;
    sendBroadcast("typing", { userId: profile.id, name: profile.displayName });
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--page)]">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-[var(--line)] bg-[var(--panel)] px-2.5 sm:px-3">
        <Link href="/" className="focus-ring flex items-center gap-2 rounded-[3px]" aria-label="CalcDesk calculator">
          <BrandMark />
          <span className="text-[14px] font-semibold text-ink-900 dark:text-ink-50">CalcDesk</span>
          <span className="hidden h-4 w-px bg-[var(--line)] sm:block" />
          <span className="hidden text-[10px] font-medium text-ink-500 dark:text-ink-400 sm:block">Workspace</span>
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <span className="mr-1 hidden items-center gap-1.5 rounded-[3px] border border-[var(--line)] px-2 py-1 text-[9px] font-medium text-ink-500 dark:text-ink-400 md:flex">
            <LockKeyhole size={10} />
            PIN protected
          </span>
          <Link
            href="/"
            className="focus-ring flex items-center gap-1.5 rounded-[3px] px-2 py-1.5 text-[10px] font-medium text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
            title="Return to calculator"
          >
            <Calculator size={14} strokeWidth={1.8} />
            <span className="hidden sm:inline">Calculator</span>
          </Link>
          <button
            type="button"
            onClick={onLock}
            className="focus-ring flex items-center gap-1.5 rounded-[3px] border border-ink-200 px-2 py-1.5 text-[10px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
            title="Lock workspace"
          >
            <LockKeyhole size={12} strokeWidth={1.8} />
            <span className="hidden sm:inline">Lock</span>
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="focus-ring ml-0.5 rounded-full"
            title="Workspace settings"
            aria-label="Workspace settings"
          >
            <Avatar name={profile.displayName} url={profile.avatarUrl} size={30} />
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside
          className={`${activeId ? "hidden lg:flex" : "flex"} w-full shrink-0 border-r border-[var(--line)] lg:w-[300px]`}
        >
          <div className="w-full">
            <ConversationList
              conversations={conversations}
              activeId={activeId}
              profile={profile}
              search={search}
              onSearch={setSearch}
              onSelect={(id) => {
                setActiveId(id);
                setShowDetails(false);
              }}
              onNew={() => setShowNew(true)}
              onContacts={() => setShowContacts(true)}
              onSettings={() => setShowSettings(true)}
              requestCount={incoming.length}
              loading={loadingList}
              isOnline={isOnline}
            />
          </div>
        </aside>

        <main className={`${activeId ? "flex" : "hidden lg:flex"} min-w-0 flex-1 flex-col`}>
          {activeConversation ? (
            <ChatPanel
              conversation={activeConversation}
              details={details}
              messages={messages}
              profile={profile}
              loading={loadingChat || loadingMore}
              hasMore={hasMore}
              typingNames={typingNames}
              online={
                activeConversation.type === "direct"
                  ? isOnline(
                      activeConversation.members.find((member) => member.userId !== profile.id)?.userId ?? "",
                    )
                  : false
              }
              onBack={() => setActiveId(null)}
              onOpenDetails={() => setShowDetails(true)}
              onLoadMore={() => void loadMore()}
              onSend={sendMessage}
              onEdit={editMessage}
              onDelete={(message) => setDeleteTarget(message)}
              onReact={(message, reaction) => void reactToMessage(message, reaction)}
              onReport={openMessageReport}
              onTyping={onTyping}
              onTogglePin={() => void togglePreference("pinned")}
              onToggleMute={() => void togglePreference("muted")}
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--line)] text-ink-400">
                <MessageSquare size={22} strokeWidth={1.5} />
              </div>
              <h2 className="mt-3 text-[14px] font-semibold text-ink-800 dark:text-ink-100">
                Select a conversation
              </h2>
              <p className="mt-1 max-w-[300px] text-[10px] leading-4 text-ink-400 dark:text-ink-500">
                Direct messages and group chats are private to your workspace. Choose a conversation or
                start a new one.
              </p>
              <button
                type="button"
                onClick={() => setShowNew(true)}
                className="focus-ring mt-4 flex items-center gap-1.5 rounded-[3px] bg-navy-900 px-3 py-2 text-[11px] font-medium text-white hover:bg-navy-800 dark:bg-navy-600 dark:hover:bg-navy-500"
              >
                <Plus size={13} /> New conversation
              </button>
            </div>
          )}
        </main>

        {showDetails && details && activeConversation && (
          <>
            <aside className="hidden w-[290px] shrink-0 border-l border-[var(--line)] xl:flex">
              <div className="w-full">
                <ConversationDetailsPanel
                  details={details}
                  conversation={activeConversation}
                  profile={profile}
                  friends={friends}
                  isOnline={isOnline}
                  onClose={() => setShowDetails(false)}
                  onUpdated={onConversationUpdated}
                  onLeft={() => void onLeft()}
                  onBlocked={() => void onBlocked()}
                  onReport={(user) => setReportTarget({ user })}
                  onOpenContacts={() => {
                    setShowDetails(false);
                    setShowContacts(true);
                  }}
                />
              </div>
            </aside>
            <div className="fixed inset-0 z-40 flex justify-end bg-ink-950/40 xl:hidden">
              <button
                type="button"
                aria-label="Close details"
                className="absolute inset-0 cursor-default"
                onClick={() => setShowDetails(false)}
              />
              <div className="relative h-full w-[320px] max-w-[90vw] border-l border-[var(--line)] bg-[var(--panel)]">
                <ConversationDetailsPanel
                  details={details}
                  conversation={activeConversation}
                  profile={profile}
                  friends={friends}
                  isOnline={isOnline}
                  onClose={() => setShowDetails(false)}
                  onUpdated={onConversationUpdated}
                  onLeft={() => void onLeft()}
                  onBlocked={() => void onBlocked()}
                  onReport={(user) => setReportTarget({ user })}
                  onOpenContacts={() => {
                    setShowDetails(false);
                    setShowContacts(true);
                  }}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {showNew && (
        <NewConversationDialog
          friends={friends}
          onClose={() => setShowNew(false)}
          onCreateDirect={createDirect}
          onCreateGroup={createGroup}
          onOpenContacts={() => {
            setShowNew(false);
            setShowContacts(true);
          }}
        />
      )}

      {showContacts && (
        <ContactsDialog
          friends={friends}
          incoming={incoming}
          outgoing={outgoing}
          onClose={() => setShowContacts(false)}
          onRefresh={loadFriends}
          onStartChat={createDirect}
        />
      )}

      {showSettings && (
        <WorkspaceSettingsDialog
          profile={profile}
          preferences={preferences}
          email={status.email}
          onClose={() => setShowSettings(false)}
          onUpdated={(nextProfile, nextPreferences) => {
            onProfileChange(nextProfile);
            onPreferencesChange(nextPreferences);
          }}
          onSignOut={onSignOut}
        />
      )}

      {reportTarget && (
        <ReportDialog
          reportedUserId={reportTarget.user.id}
          reportedName={reportTarget.user.displayName}
          messageId={reportTarget.messageId}
          onClose={() => setReportTarget(null)}
        />
      )}

      {deleteTarget && (
        <Modal
          title="Delete message"
          subtitle="This removes the message for everyone in the conversation."
          onClose={() => setDeleteTarget(null)}
          width="sm"
        >
          <div className="p-4">
            <p className="rounded-[3px] border border-[var(--line)] bg-[var(--panel-muted)] px-3 py-2 text-[11px] leading-5 text-ink-600 dark:text-ink-300">
              {deleteTarget.content.slice(0, 240)}
            </p>
            <div className="mt-3 flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="focus-ring rounded-[3px] border border-ink-200 px-2.5 py-1.5 text-[10px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void performDelete()}
                disabled={deleting}
                className="focus-ring flex items-center gap-1.5 rounded-[3px] bg-[#8b2f2f] px-2.5 py-1.5 text-[10px] font-medium text-white disabled:opacity-60"
              >
                {deleting && <Loader2 size={12} className="animate-spin" />}
                Delete
              </button>
            </div>
          </div>
        </Modal>
      )}

      {toast && <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />}
    </div>
  );
}
