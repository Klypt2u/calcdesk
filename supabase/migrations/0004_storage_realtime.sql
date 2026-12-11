-- Public image buckets with owner-scoped upload policies.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('group-icons', 'group-icons', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatar images are publicly readable" on storage.objects;
create policy "avatar images are publicly readable"
  on storage.objects for select using (bucket_id = 'avatars');

drop policy if exists "users upload their own avatar" on storage.objects;
create policy "users upload their own avatar"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "users update their own avatar" on storage.objects;
create policy "users update their own avatar"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "users delete their own avatar" on storage.objects;
create policy "users delete their own avatar"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "group icons are publicly readable" on storage.objects;
create policy "group icons are publicly readable"
  on storage.objects for select using (bucket_id = 'group-icons');

drop policy if exists "group admins upload icons" on storage.objects;
create policy "group admins upload icons"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'group-icons'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.is_conversation_admin(((storage.foldername(name))[1])::uuid, auth.uid())
  );

drop policy if exists "group admins update icons" on storage.objects;
create policy "group admins update icons"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'group-icons'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.is_conversation_admin(((storage.foldername(name))[1])::uuid, auth.uid())
  );

drop policy if exists "group admins delete icons" on storage.objects;
create policy "group admins delete icons"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'group-icons'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.is_conversation_admin(((storage.foldername(name))[1])::uuid, auth.uid())
  );

-- Supabase Realtime private channels. Only conversation members can receive or send
-- signals for a room. Message content is fetched through the authorized API.
-- Realtime already enables RLS on realtime.messages. The postgres role cannot alter
-- that table, so only the policies below are created here.
-- verify with: select relrowsecurity from pg_class where oid = 'realtime.messages'::regclass;

drop policy if exists "calcdesk receive private signals" on realtime.messages;
create policy "calcdesk receive private signals"
  on realtime.messages for select to authenticated
  using (
    realtime.topic() = 'workspace:online'
    or (
      realtime.topic() ~ '^room:[0-9a-f-]{36}$'
      and public.is_conversation_member(substring(realtime.topic() from 6)::uuid, auth.uid())
    )
  );

drop policy if exists "calcdesk send private signals" on realtime.messages;
create policy "calcdesk send private signals"
  on realtime.messages for insert to authenticated
  with check (
    realtime.topic() = 'workspace:online'
    or (
      realtime.topic() ~ '^room:[0-9a-f-]{36}$'
      and public.is_conversation_member(substring(realtime.topic() from 6)::uuid, auth.uid())
    )
  );
