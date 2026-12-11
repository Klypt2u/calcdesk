-- CalcDesk database functions
-- Security definer functions keep membership checks and PIN checks on the server.

create or replace function public.is_conversation_member(
  p_conversation_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id and user_id = p_user_id
  );
$$;

create or replace function public.is_conversation_admin(
  p_conversation_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id
      and user_id = p_user_id
      and role in ('owner', 'admin')
  );
$$;

create or replace function public.are_friends(p_user_a uuid, p_user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.friendships
    where user_a = least(p_user_a, p_user_b)
      and user_b = greatest(p_user_a, p_user_b)
  );
$$;

create or replace function public.is_blocked(p_user_a uuid, p_user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.blocked_users
    where (blocker_id = p_user_a and blocked_id = p_user_b)
       or (blocker_id = p_user_b and blocked_id = p_user_a)
  );
$$;

create or replace function public.is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (
    select 1 from public.profiles where username = lower(trim(p_username))
  );
$$;

create or replace function public.has_workspace_pin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and pin_hash is not null
  );
$$;

create or replace function public.set_workspace_pin(p_pin text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if p_pin !~ '^[0-9]{4,8}$' then
    raise exception 'PIN must contain 4 to 8 digits';
  end if;

  update public.profiles
  set pin_hash = crypt(p_pin, gen_salt('bf', 10)),
      pin_failed_attempts = 0,
      pin_locked_until = null
  where id = auth.uid();
end;
$$;

create or replace function public.verify_workspace_pin(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_profile public.profiles%rowtype;
  v_remaining integer;
  v_retry integer;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  select * into v_profile from public.profiles where id = auth.uid() for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'profile_not_found');
  end if;
  if v_profile.pin_hash is null then
    return jsonb_build_object('ok', false, 'needs_setup', true);
  end if;

  if v_profile.pin_locked_until is not null and v_profile.pin_locked_until > now() then
    v_retry := greatest(1, ceil(extract(epoch from (v_profile.pin_locked_until - now())))::integer);
    return jsonb_build_object('ok', false, 'locked', true, 'retry_after', v_retry);
  end if;

  if crypt(p_pin, v_profile.pin_hash) = v_profile.pin_hash then
    update public.profiles
    set pin_failed_attempts = 0, pin_locked_until = null
    where id = auth.uid();
    return jsonb_build_object('ok', true);
  end if;

  if v_profile.pin_failed_attempts + 1 >= 5 then
    update public.profiles
    set pin_failed_attempts = 0,
        pin_locked_until = now() + interval '5 minutes'
    where id = auth.uid();
    return jsonb_build_object('ok', false, 'locked', true, 'retry_after', 300, 'remaining', 0);
  end if;

  v_remaining := 4 - v_profile.pin_failed_attempts;
  update public.profiles
  set pin_failed_attempts = pin_failed_attempts + 1
  where id = auth.uid();

  return jsonb_build_object('ok', false, 'remaining', v_remaining);
end;
$$;

create or replace function public.check_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_allowed boolean;
begin
  insert into public.rate_limits (key, window_start, count)
  values (left(p_key, 200), now(), 1)
  on conflict (key) do update
  set count = case
        when rate_limits.window_start < now() - make_interval(secs => p_window_seconds) then 1
        else rate_limits.count + 1
      end,
      window_start = case
        when rate_limits.window_start < now() - make_interval(secs => p_window_seconds) then now()
        else rate_limits.window_start
      end
  returning count <= p_limit into v_allowed;

  return coalesce(v_allowed, false);
end;
$$;

create or replace function public.list_conversations_for_user(p_user uuid)
returns table (
  id uuid,
  type text,
  name text,
  icon_url text,
  created_by uuid,
  created_at timestamptz,
  updated_at timestamptz,
  role text,
  pinned boolean,
  muted boolean,
  last_read_at timestamptz,
  last_message text,
  last_message_at timestamptz,
  last_message_sender_id uuid,
  last_message_deleted boolean,
  unread_count bigint,
  members jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.type,
    c.name,
    c.icon_url,
    c.created_by,
    c.created_at,
    c.updated_at,
    cm.role,
    cm.pinned,
    cm.muted,
    rr.last_read_at,
    lm.content as last_message,
    lm.created_at as last_message_at,
    lm.sender_id as last_message_sender_id,
    (lm.deleted_at is not null) as last_message_deleted,
    (
      select count(*)
      from public.messages m
      where m.conversation_id = c.id
        and m.sender_id <> p_user
        and m.deleted_at is null
        and m.created_at > coalesce(rr.last_read_at, cm.joined_at)
    ) as unread_count,
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'userId', cm2.user_id,
            'role', cm2.role,
            'username', p2.username,
            'displayName', p2.display_name,
            'avatarUrl', p2.avatar_url,
            'lastReadAt', rr2.last_read_at,
            'lastSeenAt', p2.last_seen_at
          )
          order by cm2.joined_at
        )
        from public.conversation_members cm2
        join public.profiles p2 on p2.id = cm2.user_id
        left join public.read_receipts rr2
          on rr2.conversation_id = cm2.conversation_id and rr2.user_id = cm2.user_id
        where cm2.conversation_id = c.id
      ),
      '[]'::jsonb
    ) as members
  from public.conversation_members cm
  join public.conversations c on c.id = cm.conversation_id
  left join public.read_receipts rr
    on rr.conversation_id = c.id and rr.user_id = p_user
  left join lateral (
    select m.content, m.created_at, m.sender_id, m.deleted_at
    from public.messages m
    where m.conversation_id = c.id
    order by m.created_at desc
    limit 1
  ) lm on true
  where cm.user_id = p_user
  order by cm.pinned desc, coalesce(lm.created_at, c.updated_at) desc;
$$;

create or replace function public.create_direct_conversation(p_user uuid, p_other uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_low uuid;
  v_high uuid;
begin
  if p_user = p_other then
    raise exception 'You cannot message yourself';
  end if;
  if not public.are_friends(p_user, p_other) then
    raise exception 'A friendship is required before messaging';
  end if;
  if public.is_blocked(p_user, p_other) then
    raise exception 'Messaging is unavailable with this user';
  end if;

  v_low := least(p_user, p_other);
  v_high := greatest(p_user, p_other);
  perform pg_advisory_xact_lock(hashtext(v_low::text || ':' || v_high::text));

  select conversation_id into v_id
  from public.direct_conversation_pairs
  where user_low = v_low and user_high = v_high;

  if v_id is not null then
    return v_id;
  end if;

  insert into public.conversations (type, created_by)
  values ('direct', p_user)
  returning id into v_id;

  insert into public.direct_conversation_pairs (conversation_id, user_low, user_high)
  values (v_id, v_low, v_high);

  insert into public.conversation_members (conversation_id, user_id, role)
  values (v_id, p_user, 'member'), (v_id, p_other, 'member');

  return v_id;
end;
$$;

create or replace function public.create_group_conversation(
  p_user uuid,
  p_name text,
  p_member_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_members uuid[];
  v_member uuid;
begin
  if char_length(trim(coalesce(p_name, ''))) < 1 or char_length(trim(p_name)) > 60 then
    raise exception 'Group name must contain 1 to 60 characters';
  end if;

  select array_agg(distinct member_id)
  into v_members
  from unnest(coalesce(p_member_ids, array[]::uuid[])) as member_id
  where member_id <> p_user;

  if v_members is null or array_length(v_members, 1) < 1 then
    raise exception 'Select at least one group member';
  end if;
  if array_length(v_members, 1) > 49 then
    raise exception 'A group can contain up to 50 members';
  end if;

  foreach v_member in array v_members loop
    if not public.are_friends(p_user, v_member) then
      raise exception 'Group members must be friends';
    end if;
    if public.is_blocked(p_user, v_member) then
      raise exception 'A selected user is unavailable';
    end if;
  end loop;

  insert into public.conversations (type, name, created_by)
  values ('group', trim(p_name), p_user)
  returning id into v_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values (v_id, p_user, 'owner');

  foreach v_member in array v_members loop
    insert into public.conversation_members (conversation_id, user_id, role)
    values (v_id, v_member, 'member');
  end loop;

  return v_id;
end;
$$;

create or replace function public.accept_friend_request(p_request_id uuid, p_user uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.friend_requests%rowtype;
begin
  select * into v_request
  from public.friend_requests
  where id = p_request_id and receiver_id = p_user and status = 'pending'
  for update;

  if not found then
    raise exception 'Friend request not found';
  end if;

  update public.friend_requests
  set status = 'accepted', responded_at = now()
  where id = p_request_id;

  insert into public.friendships (user_a, user_b)
  values (least(v_request.sender_id, p_user), greatest(v_request.sender_id, p_user))
  on conflict (user_a, user_b) do nothing;

  return v_request.sender_id;
end;
$$;

-- Function permissions. All writes go through the server or a security definer function.
revoke all on function public.is_conversation_member(uuid, uuid) from public;
revoke all on function public.is_conversation_admin(uuid, uuid) from public;
revoke all on function public.are_friends(uuid, uuid) from public;
revoke all on function public.is_blocked(uuid, uuid) from public;
revoke all on function public.is_username_available(text) from public;
revoke all on function public.has_workspace_pin() from public;
revoke all on function public.set_workspace_pin(text) from public;
revoke all on function public.verify_workspace_pin(text) from public;
revoke all on function public.check_rate_limit(text, integer, integer) from public;
revoke all on function public.list_conversations_for_user(uuid) from public;
revoke all on function public.create_direct_conversation(uuid, uuid) from public;
revoke all on function public.create_group_conversation(uuid, text, uuid[]) from public;
revoke all on function public.accept_friend_request(uuid, uuid) from public;

grant execute on function public.is_conversation_member(uuid, uuid) to authenticated, service_role;
grant execute on function public.is_conversation_admin(uuid, uuid) to authenticated, service_role;
grant execute on function public.are_friends(uuid, uuid) to authenticated, service_role;
grant execute on function public.is_blocked(uuid, uuid) to authenticated, service_role;
grant execute on function public.is_username_available(text) to anon, authenticated, service_role;
grant execute on function public.has_workspace_pin() to authenticated, service_role;
grant execute on function public.set_workspace_pin(text) to authenticated, service_role;
grant execute on function public.verify_workspace_pin(text) to authenticated, service_role;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
grant execute on function public.list_conversations_for_user(uuid) to service_role;
grant execute on function public.create_direct_conversation(uuid, uuid) to service_role;
grant execute on function public.create_group_conversation(uuid, text, uuid[]) to service_role;
grant execute on function public.accept_friend_request(uuid, uuid) to service_role;
