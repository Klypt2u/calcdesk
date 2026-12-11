export type Profile = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  lastSeenAt: string | null;
};

export type Preferences = {
  theme: "light" | "dark";
  angleMode: "deg" | "rad";
  notificationsEnabled: boolean;
  notificationSound: boolean;
  onlineVisibility: "everyone" | "contacts" | "nobody";
  allowContactRequests: boolean;
  messagePreviews: boolean;
  workspaceAutoLockMinutes: number;
};

export type ConversationMember = {
  userId: string;
  role: "owner" | "admin" | "member";
  username: string;
  displayName: string;
  avatarUrl: string | null;
  lastReadAt: string | null;
  lastSeenAt: string | null;
};

export type ConversationSummary = {
  id: string;
  type: "direct" | "group";
  name: string | null;
  iconUrl: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  role: "owner" | "admin" | "member";
  pinned: boolean;
  muted: boolean;
  lastReadAt: string | null;
  lastMessage: string | null;
  lastMessageAt: string | null;
  lastMessageSenderId: string | null;
  lastMessageDeleted: boolean;
  unreadCount: number;
  members: ConversationMember[];
};

export type Reaction = {
  reaction: "like" | "agree" | "question" | "important";
  userId: string;
  username: string;
};

export type ReplyPreview = {
  id: string;
  content: string;
  senderId: string;
  senderName: string;
  deleted: boolean;
};

export type Message = {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  senderAvatarUrl: string | null;
  content: string;
  createdAt: string;
  editedAt: string | null;
  deletedAt: string | null;
  replyTo: ReplyPreview | null;
  reactions: Reaction[];
};

export type ConversationDetails = {
  conversation: {
    id: string;
    type: "direct" | "group";
    name: string | null;
    iconUrl: string | null;
    createdBy: string;
    createdAt: string;
    updatedAt: string;
  };
  members: ConversationMember[];
  me: { role: "owner" | "admin" | "member"; pinned: boolean; muted: boolean };
};

export type FriendSummary = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  lastSeenAt: string | null;
};

export type FriendRequestSummary = {
  id: string;
  createdAt: string;
  user: FriendSummary;
};

export type WorkspaceStatus = {
  authenticated: boolean;
  hasPin: boolean;
  unlocked: boolean;
  profile?: Profile;
  preferences?: Preferences;
  email?: string;
  emailVerified?: boolean;
};
