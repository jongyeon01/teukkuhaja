-- 읽기 권한(PRD-권한매트릭스, PRD-API명세 "테이블 읽기")과 Realtime 비공개 채널 권한.
-- 익명 로그인 사용자도 역할은 authenticated다.

-- Supabase 기본값은 public 테이블 전체 SELECT를 anon·authenticated에 준다.
-- 전부 회수하고 노출할 컬럼만 다시 부여한다(컬럼 권한으로 nickname_key 등 비노출 컬럼을 막는다).
revoke select on all tables in schema public from anon, authenticated;

grant select (id, code, lights_on, created_at) on public.rooms to authenticated;
grant select (id, room_id, nickname, created_at) on public.participants to authenticated;
grant select on public.ornaments to authenticated;
grant select on public.hidden_ornaments to authenticated;
grant select (launched_at) on public.app_settings to anon, authenticated;

-- 멤버십 판정 함수는 API로 노출되지 않는 스키마에 둔다(public이면 RPC로 호출 가능해진다).
-- security definer: participant_sessions는 클라이언트가 읽을 수 없으므로 정책 안에서 대신 조회한다.
create schema if not exists private;
grant usage on schema private to authenticated;

create function private.is_room_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.participant_sessions s
    where s.room_id = p_room_id and s.user_id = (select auth.uid())
  );
$$;

create function private.is_my_participant(p_participant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.participant_sessions s
    where s.participant_id = p_participant_id and s.user_id = (select auth.uid())
  );
$$;

-- 채널 이름 room:{uuid}를 방 ID로 바꾼다. 형식이 틀리면 캐스팅 오류 대신 null을 돌려 거부되게 한다.
create function private.room_id_from_topic(p_topic text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_topic ~ '^room:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then substring(p_topic from 6)::uuid
  end;
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

create policy "참여자는 자기 방을 본다" on public.rooms
  for select to authenticated
  using ((select private.is_room_member(id)));

create policy "참여자는 같은 방 참여자를 본다" on public.participants
  for select to authenticated
  using ((select private.is_room_member(room_id)));

create policy "참여자는 같은 방 장식을 본다" on public.ornaments
  for select to authenticated
  using ((select private.is_room_member(room_id)));

create policy "본인 숨김 설정만 본다" on public.hidden_ornaments
  for select to authenticated
  using ((select private.is_my_participant(participant_id)));

create policy "출시 시각은 누구나 본다" on public.app_settings
  for select to anon, authenticated
  using (true);

-- Realtime 비공개 채널 room:{rooms.id}: 그 방 참여자만 받고(select) 보낸다(insert: 커서 broadcast·Presence)
create policy "방 참여자만 채널 수신" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select private.is_room_member(private.room_id_from_topic(realtime.topic())))
  );

create policy "방 참여자만 채널 송신" on realtime.messages
  for insert to authenticated
  with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select private.is_room_member(private.room_id_from_topic(realtime.topic())))
  );
