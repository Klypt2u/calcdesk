-- CalcDesk row-level security
-- Authenticated clients receive read-only access to rows they are allowed to see.
-- All mutations are performed by server route handlers after session and PIN checks.

alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.friendships enable row level security;
alter table public.friend_requests enable row level security;
alter table public.conversations enable row level security;
alter table public.direct_conversation_pairs enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.read_receipts enable row level security;
alter table public.blocked_users enable row level security;
alter table public.user_reports enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select (id, username, display_name, avatar_url, bio, last_seen_at, created_at, updated_at)
  on public.profiles to authenticated;

revoke all on public.user_preferences from anon, authenticated;
grant select on public.user_preferences to authenticated;

revoke all on public.friendships from anon, authenticated;
grant select on public.friendships to authenticated;

revoke all on public.friend_requests from anon, authenticated;
grant select on public.friend_requests to authenticated;

revoke all on public.conversations from anon, authenticated;
grant select on public.conversations to authenticated;

revoke all on public.direct_conversation_pairs from anon, authenticated;

revoke all on public.conversation_members from anon, authenticated;
grant select on public.conversation_members to authenticated;

revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;

revoke all on public.message_reactions from anon, authenticated;
grant select on public.message_reactions to authenticated;

revoke all on public.read_receipts from anon, authenticated;
grant select on public.read_receipts to authenticated;

revoke all on public.blocked_users from anon, authenticated;
grant select on public.blocked_users to authenticated;

revoke all on public.user_reports from anon, authenticated;
grant select on public.user_reports to authenticated;

revoke all on public.rate_limits from anon, authenticated;

drop policy if exists "profiles are visible to signed in users" on public.profiles;
create policy "profiles are visible to signed in users"
  on public.profiles for select to authenticated using (true);

drop policy if exists "users read their own preferences" on public.user_preferences;
create policy "users read their own preferences"
  on public.user_preferences for select to authenticated using (user_id = auth.uid());

drop policy if exists "users read their friendships" on public.friendships;
create policy "users read their friendships"
  on public.friendships for select to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());

drop policy if exists "users read their friend requests" on public.friend_requests;
create policy "users read their friend requests"
  on public.friend_requests for select to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

drop policy if exists "members read conversations" on public.conversations;
create policy "members read conversations"
  on public.conversations for select to authenticated
  using (public.is_conversation_member(id, auth.uid()));

drop policy if exists "members read conversation members" on public.conversation_members;
create policy "members read conversation members"
  on public.conversation_members for select to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

drop policy if exists "members read messages" on public.messages;
create policy "members read messages"
  on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

drop policy if exists "members read reactions" on public.message_reactions;
create policy "members read reactions"
  on public.message_reactions for select to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_id
        and public.is_conversation_member(m.conversation_id, auth.uid())
    )
  );

drop policy if exists "members read receipts" on public.read_receipts;
create policy "members read receipts"
  on public.read_receipts for select to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

drop policy if exists "users read their block list" on public.blocked_users;
create policy "users read their block list"
  on public.blocked_users for select to authenticated using (blocker_id = auth.uid());

drop policy if exists "users read their reports" on public.user_reports;
create policy "users read their reports"
  on public.user_reports for select to authenticated using (reporter_id = auth.uid());

-- No insert, update or delete policies are intentionally defined for messaging tables.
-- The service role in server routes performs writes after authorization.
