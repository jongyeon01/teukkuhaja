-- RPC(docs/prd/09_API명세.md)와 Realtime 브로드캐스트 트리거.
-- 모든 쓰기 규칙(BR)을 여기서 강제한다. 클라이언트 검사는 즉시 피드백용일 뿐이다.
-- 오류는 PRD-API공통규약대로 ERRCODE P0001 + MESSAGE 'ERR-XXX-NNN'.

-- ───────────── 상수·공통 함수 (private: API로 노출되지 않음) ─────────────

-- 시각 상수(PRD-도메인규칙_상태전이). 함수로 둔 이유: 테스트가 트랜잭션 안에서 바꿔 끼울 수 있게
create function private.season_end_at() returns timestamptz
language sql immutable as $$ select timestamptz '2027-02-01 00:00:00+09' $$;

create function private.survey_end_at() returns timestamptz
language sql immutable as $$ select timestamptz '2027-01-01 00:00:00+09' $$;

-- 데이터를 바꾸지 않고 예외만 던지므로 stable. stable·immutable 함수 안에서도 부를 수 있게 한다
create function private.fail(p_code text) returns void
language plpgsql stable as $$
begin
  raise exception using errcode = 'P0001', message = p_code;
end $$;

-- 보이는 글자 수(BR-005·BR-007, 이모지 1개 = 1자). 클라이언트는 Intl.Segmenter로 센다.
-- ponytail: UAX #29의 근사. 결합 문자·이모지 수식·ZWJ 연결·국기만 처리한다.
-- 데바나가리 같은 일부 문자 체계의 결합 표시는 더 많이 셀 수 있다(그 경우 서버가 더 엄격).
create function private.grapheme_length(p text) returns int
language sql immutable set search_path = '' as $$
  select char_length(
    regexp_replace(
      regexp_replace(
        regexp_replace(normalize(p, nfc), '‍.', '', 'g'),
        '[̀-ͯ᪰-᫿᷀-᷿⃐-⃿︀-️︠-︯\U0001F3FB-\U0001F3FF\U000E0020-\U000E007F]',
        '', 'g'),
      '[\U0001F1E6-\U0001F1FF]{2}', 'x', 'g'));
$$;

-- 화면에 아무것도 그리지 않는 문자를 지운다. 공백 판정(\s)에도, 글자 판정([[:alnum:]])에도 걸리지 않아
-- "투명 닉네임"이나 금칙어 사이에 끼워 넣는 우회(예: '시' + U+3164 + '발')에 쓰이기 때문이다.
-- 제로폭(200B·200C·2060·FEFF), 한글 채움(115F·1160·3164·FFA0), 방향 제어(200E·200F·202A~202E·2066~2069),
-- 소프트 하이픈(00AD). ZWJ(200D)는 이모지 연결(👨‍👩‍👧)에 필요해 여기서 지우지 않는다.
create function private.strip_invisible(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(p,
    '[\u00AD\u115F\u1160\u200B\u200C\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\u3164\uFEFF\uFFA0]', '', 'g');
$$;

-- 보이지 않는 문자를 지우고 앞뒤 공백을 지운다(BR-005·BR-007). btrim은 공백 문자 하나만 지우므로 정규식을 쓴다.
-- 남은 것이 ZWJ·변형 선택자뿐이면 보이는 글자가 없으므로 빈 문자열로 본다.
create function private.trim_text(p text) returns text
language sql immutable set search_path = '' as $$
  select case when regexp_replace(t, '[\u200D\uFE00-\uFE0F]', '', 'g') = '' then '' else t end
  from (select regexp_replace(private.strip_invisible(p) collate pg_c_utf8, '^\s+|\s+$', '', 'g') as t) x;
$$;

-- 금칙어 정규화(BR-007 판정 1항): NFC, 문자·숫자만, 소문자.
-- pg_c_utf8: DB 로케일이 C면 [[:alnum:]]가 한글을 지워 판정이 무력화되므로 명시
create function private.normalize_for_ban(p text) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(private.strip_invisible(normalize(p, nfc)) collate pg_c_utf8, '[^[:alnum:]]', '', 'g'));
$$;

-- 금칙어 판정(BR-007 판정 2·3항): ban 항목이 부분 문자열로 있고, 그 위치가 allow 항목 구간 안이 아니면 금칙어.
-- docs/research/금칙어-목록/build.py의 banned()와 같은 규칙이다.
create function private.is_banned(p text) returns boolean
language plpgsql stable set search_path = '' as $$
declare
  s text := private.normalize_for_ban(p);
  t text;
  pos int;
  base int;
begin
  if s = '' then return false; end if;
  for t in select term from public.banned_terms where kind = 'ban' and strpos(s, term) > 0 loop
    base := 0;
    loop
      pos := strpos(substr(s, base + 1), t);
      exit when pos = 0;
      pos := base + pos;  -- 1부터 시작하는 위치
      if not exists (
        select 1
        from public.banned_terms a,
             lateral generate_series(1, char_length(s) - char_length(a.term) + 1) i
        where a.kind = 'allow'
          and substr(s, i, char_length(a.term)) = a.term
          and i <= pos and pos + char_length(t) <= i + char_length(a.term)
      ) then
        return true;
      end if;
      base := pos;
    end loop;
  end loop;
  return false;
end $$;

-- 고정 창 빈도 제한(BR-012). 초과 시 예외로 트랜잭션이 롤백되어 카운터도 한도에 머문다.
create function private.rate_limit(p_action text, p_max int, p_window interval) returns void
language plpgsql set search_path = '' as $$
declare
  n int;
begin
  insert into public.rate_limit_counters (user_id, action, window_start, count)
  values (auth.uid(), p_action, date_bin(p_window, now(), timestamptz '2000-01-01'), 1)
  on conflict (user_id, action, window_start) do update set count = public.rate_limit_counters.count + 1
  returning count into n;
  if n > p_max then perform private.fail('ERR-RATE-001'); end if;
end $$;

create function private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then perform private.fail('ERR-AUTH-002'); end if;
  return auth.uid();
end $$;

create function private.room_id_by_code(p_code text) returns uuid
language plpgsql stable set search_path = '' as $$
declare id uuid;
begin
  select r.id into id from public.rooms r where r.code = p_code;
  if id is null then perform private.fail('ERR-ROOM-001'); end if;
  return id;
end $$;

-- 호출자가 이 방의 참여자인지(PRD-API명세 "참여자"). 아니면 ERR-AUTH-002
create function private.my_participant_id(p_room_id uuid) returns uuid
language plpgsql stable set search_path = '' as $$
declare pid uuid;
begin
  select s.participant_id into pid from public.participant_sessions s
  where s.room_id = p_room_id and s.user_id = auth.uid();
  if pid is null then perform private.fail('ERR-AUTH-002'); end if;
  return pid;
end $$;

create function private.check_not_ended() returns void
language plpgsql stable set search_path = '' as $$
begin
  if now() >= private.season_end_at() then perform private.fail('ERR-ROOM-003'); end if;
end $$;

-- 닉네임 검사(BR-004·BR-005·BR-014) 후 앞뒤 공백을 지운 값을 돌려준다
create function private.valid_nickname(p_nickname text, p_age_confirmed boolean) returns text
language plpgsql stable set search_path = '' as $$
declare n text := private.trim_text(p_nickname);
begin
  if p_age_confirmed is not true then perform private.fail('ERR-JOIN-004'); end if;
  if n is null or private.grapheme_length(n) not between 1 and 10 then perform private.fail('ERR-JOIN-001'); end if;
  if private.is_banned(n) then perform private.fail('ERR-JOIN-003'); end if;
  return n;
end $$;

-- 메시지 검사(BR-007). 공백만이면 메시지 없음(null)
create function private.valid_message(p_message text) returns text
language plpgsql stable set search_path = '' as $$
declare m text := nullif(private.trim_text(p_message), '');
begin
  if m is null then return null; end if;
  if private.grapheme_length(m) > 100 then perform private.fail('ERR-TREE-002'); end if;
  if private.is_banned(m) then perform private.fail('ERR-TREE-003'); end if;
  return m;
end $$;

-- 장식 종류와 좌표(ERR-TREE-006). 종류는 DESIGN.md 장식 카탈로그 6종
create function private.check_ornament_input(p_kind text, p_x real, p_y real) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_kind is not null and p_kind not in ('ball', 'star', 'bell', 'cane', 'gift', 'sock') then
    perform private.fail('ERR-TREE-006');
  end if;
  if (p_x is not null and p_x not between 0 and 1) or (p_y is not null and p_y not between 0 and 1) then
    perform private.fail('ERR-TREE-006');
  end if;
end $$;

-- 128비트 무작위 base64url(PRD-공통규약 식별자)
create function private.new_token() returns text
language sql volatile set search_path = '' as $$
  select rtrim(translate(encode(extensions.gen_random_bytes(16), 'base64'), '+/', '-_'), '=');
$$;

-- 12자 base58. 거부 표집으로 문자 분포를 고르게 한다(232 = 58 × 4)
create function private.new_room_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  alphabet constant text := '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  code text := '';
  b int;
begin
  while char_length(code) < 12 loop
    b := get_byte(extensions.gen_random_bytes(1), 0);
    if b < 232 then code := code || substr(alphabet, b % 58 + 1, 1); end if;
  end loop;
  return code;
end $$;

-- 참여자·비밀값·세션을 한 번에 만든다. 닉네임 중복이면 ERR-JOIN-002
create function private.add_participant(p_room_id uuid, p_nickname text) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  pid uuid;
  token text := private.new_token();
begin
  begin
    insert into public.participants (room_id, nickname, age_confirmed_at)
    values (p_room_id, p_nickname, now()) returning id into pid;
  exception when unique_violation then
    perform private.fail('ERR-JOIN-002');
  end;
  insert into public.participant_secrets (participant_id, reentry_token) values (pid, token);
  insert into public.participant_sessions (participant_id, user_id, room_id) values (pid, auth.uid(), p_room_id);
  return jsonb_build_object('participant_id', pid, 'reentry_token', token);
end $$;

-- ───────────── 입장 ─────────────

create function public.get_room_gate(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  rid uuid;
  n int;
  member boolean := false;
begin
  select r.id into rid from public.rooms r where r.code = p_code;
  if rid is not null then
    select count(*) into n from public.participants p where p.room_id = rid;
    member := auth.uid() is not null and exists (
      select 1 from public.participant_sessions s where s.room_id = rid and s.user_id = auth.uid());
  end if;
  return jsonb_build_object(
    'status', case
      when now() >= private.season_end_at() then 'season_ended'
      when rid is null then 'not_found'
      when n >= 5 then 'full'
      else 'open' end,
    'remaining_seats', case when now() < private.season_end_at() and rid is not null and n < 5 then 5 - n end,
    'is_member', member);
end $$;

create function public.create_room(p_nickname text, p_age_confirmed boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  nick text;
  rid uuid;
  v_code text;
begin
  perform private.require_user();
  perform private.check_not_ended();
  if p_age_confirmed is not true then perform private.fail('ERR-JOIN-004'); end if;
  perform private.rate_limit('create_room', 5, interval '1 hour');
  nick := private.valid_nickname(p_nickname, p_age_confirmed);
  loop
    v_code := private.new_room_code();
    insert into public.rooms (code) values (v_code) on conflict (code) do nothing returning id into rid;
    exit when rid is not null;
  end loop;
  return jsonb_build_object('room_code', v_code) || private.add_participant(rid, nick);
end $$;

create function public.join_room(p_code text, p_nickname text, p_age_confirmed boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  pid uuid;
  nick text;
  n int;
begin
  perform private.require_user();
  rid := private.room_id_by_code(p_code);
  perform private.check_not_ended();
  -- 기존 참여자는 입력을 무시하고 그대로 돌려준다(BR-002, 멱등)
  select s.participant_id into pid from public.participant_sessions s where s.room_id = rid and s.user_id = auth.uid();
  if pid is not null then
    return jsonb_build_object('participant_id', pid, 'reentry_token', null, 'already_member', true);
  end if;
  if p_age_confirmed is not true then perform private.fail('ERR-JOIN-004'); end if;
  perform private.rate_limit('join', 20, interval '1 hour');
  nick := private.valid_nickname(p_nickname, p_age_confirmed);
  -- 동시 제출 경합에서도 5명을 넘지 않도록 방 행을 잠근 뒤 센다(BR-001)
  perform 1 from public.rooms r where r.id = rid for update;
  select count(*) into n from public.participants p where p.room_id = rid;
  if n >= 5 then perform private.fail('ERR-ROOM-002'); end if;
  return private.add_participant(rid, nick) || jsonb_build_object('already_member', false);
end $$;

create function public.claim_reentry(p_code text, p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  pid uuid;
  mine uuid;
begin
  perform private.require_user();
  rid := private.room_id_by_code(p_code);
  perform private.check_not_ended();
  perform private.rate_limit('join', 20, interval '1 hour');
  select ps.participant_id into pid
  from public.participant_secrets ps join public.participants p on p.id = ps.participant_id
  where p.room_id = rid and ps.reentry_token = p_token;
  if pid is null then perform private.fail('ERR-REENTRY-001'); end if;
  select s.participant_id into mine from public.participant_sessions s where s.room_id = rid and s.user_id = auth.uid();
  if mine = pid then
    return jsonb_build_object('participant_id', pid);
  elsif mine is not null then
    perform private.fail('ERR-JOIN-005');
  end if;
  insert into public.participant_sessions (participant_id, user_id, room_id) values (pid, auth.uid(), rid);
  return jsonb_build_object('participant_id', pid);
end $$;

create function public.get_my_reentry_token(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pid uuid;
begin
  perform private.require_user();
  pid := private.my_participant_id(private.room_id_by_code(p_code));
  return jsonb_build_object('reentry_token',
    (select ps.reentry_token from public.participant_secrets ps where ps.participant_id = pid));
end $$;

-- 재발급하면 이전 토큰은 무효, 호출한 브라우저를 뺀 다른 세션은 연결 해제(BR-016)
create function public.regenerate_reentry_token(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  pid uuid;
  token text := private.new_token();
begin
  perform private.require_user();
  pid := private.my_participant_id(private.room_id_by_code(p_code));
  -- 한도는 PRD-도메인규칙_상태전이 빈도 제한 표의 join_room·claim_reentry와 같은 묶음
  perform private.rate_limit('join', 20, interval '1 hour');
  update public.participant_secrets set reentry_token = token, rotated_at = now() where participant_id = pid;
  delete from public.participant_sessions where participant_id = pid and user_id <> auth.uid();
  return jsonb_build_object('reentry_token', token);
end $$;

-- ───────────── 트리 ─────────────

create function public.place_ornament(p_code text, p_kind text, p_x real, p_y real, p_message text)
returns public.ornaments
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  pid uuid;
  msg text;
  row public.ornaments;
begin
  perform private.require_user();
  rid := private.room_id_by_code(p_code);
  pid := private.my_participant_id(rid);
  perform private.check_not_ended();
  perform private.rate_limit('ornament', 60, interval '1 minute');
  if p_kind is null or p_x is null or p_y is null then perform private.fail('ERR-TREE-006'); end if;
  perform private.check_ornament_input(p_kind, p_x, p_y);
  msg := private.valid_message(p_message);
  -- 같은 참여자의 동시 요청이 20개를 넘지 않도록 참여자 행을 잠근다(BR-015)
  perform 1 from public.participants p where p.id = pid for update;
  if (select count(*) from public.ornaments o where o.participant_id = pid) >= 20 then
    perform private.fail('ERR-TREE-004');
  end if;
  insert into public.ornaments (room_id, participant_id, kind, x, y, message)
  values (rid, pid, p_kind, p_x, p_y, msg) returning * into row;
  update public.participants set first_ornament_at = now() where id = pid and first_ornament_at is null;
  return row;
end $$;

-- 소유자 확인(BR-006). 장식이 없으면 ERR-TREE-005, 같은 방 참여자가 아니면 ERR-AUTH-002
create function private.my_ornament(p_ornament_id uuid) returns public.ornaments
language plpgsql stable set search_path = '' as $$
declare row public.ornaments;
begin
  select * into row from public.ornaments o where o.id = p_ornament_id;
  if row.id is null then perform private.fail('ERR-TREE-005'); end if;
  if private.my_participant_id(row.room_id) <> row.participant_id then perform private.fail('ERR-TREE-001'); end if;
  return row;
end $$;

-- null은 변경 없음, ''(공백만 포함)은 메시지 삭제
create function public.update_ornament(p_ornament_id uuid, p_x real, p_y real, p_message text)
returns public.ornaments
language plpgsql security definer set search_path = '' as $$
declare row public.ornaments;
begin
  perform private.require_user();
  row := private.my_ornament(p_ornament_id);
  perform private.rate_limit('ornament', 60, interval '1 minute');
  perform private.check_ornament_input(null, p_x, p_y);
  update public.ornaments o set
    x = coalesce(p_x, o.x),
    y = coalesce(p_y, o.y),
    message = case when p_message is null then o.message else private.valid_message(p_message) end,
    updated_at = now()
  where o.id = p_ornament_id
  returning * into row;
  return row;
end $$;

create function public.delete_ornament(p_ornament_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  perform private.my_ornament(p_ornament_id);
  perform private.rate_limit('ornament', 60, interval '1 minute');
  delete from public.ornaments where id = p_ornament_id;
end $$;

-- 목표 상태 지정 방식. 방 단위로 마지막 변경 후 1초 안의 요청은 무시(BR-008)
create function public.toggle_lights(p_code text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  cur boolean;
  changed_at timestamptz;
begin
  perform private.require_user();
  rid := private.room_id_by_code(p_code);
  perform private.my_participant_id(rid);
  perform private.rate_limit('lights', 30, interval '1 minute');
  select r.lights_on, r.lights_changed_at into cur, changed_at from public.rooms r where r.id = rid for update;
  if p_on is null or p_on = cur or changed_at > now() - interval '1 second' then
    return jsonb_build_object('lights_on', cur, 'changed', false);
  end if;
  update public.rooms set lights_on = p_on, lights_changed_at = now() where id = rid;
  return jsonb_build_object('lights_on', p_on, 'changed', true);
end $$;

-- 내 화면에서만 숨김(BR-009). 내 장식은 무시
create function public.set_hidden(p_ornament_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  row public.ornaments;
  pid uuid;
begin
  perform private.require_user();
  select * into row from public.ornaments o where o.id = p_ornament_id;
  if row.id is null then perform private.fail('ERR-TREE-005'); end if;
  pid := private.my_participant_id(row.room_id);
  if row.participant_id = pid then return; end if;
  if p_hidden then
    insert into public.hidden_ornaments (participant_id, ornament_id) values (pid, p_ornament_id) on conflict do nothing;
  else
    delete from public.hidden_ornaments where participant_id = pid and ornament_id = p_ornament_id;
  end if;
end $$;

-- ───────────── 판정 기록·설문 ─────────────

create function public.mark_co_presence(p_code text) returns void
language plpgsql security definer set search_path = '' as $$
declare rid uuid;
begin
  perform private.require_user();
  rid := private.room_id_by_code(p_code);
  perform private.my_participant_id(rid);
  update public.rooms set co_presence_at = now() where id = rid and co_presence_at is null;
end $$;

create function public.record_result_action(p_code text, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  pid uuid;
begin
  perform private.require_user();
  rid := private.room_id_by_code(p_code);
  pid := private.my_participant_id(rid);
  if p_kind is null or p_kind not in ('image_saved', 'result_shared') then perform private.fail('ERR-TREE-006'); end if;
  insert into public.result_actions (participant_id, kind, room_id) values (pid, p_kind, rid) on conflict do nothing;
end $$;

-- 설문 기간: 출시 시각 이상 ~ 설문 종료 시각 미만(BR-013). 같은 브라우저·같은 방 1회(BR-017)
create function public.submit_survey(p_code text, p_q1 smallint, p_q2 smallint, p_q3 smallint, p_q4 smallint)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid;
  launched timestamptz;
begin
  perform private.require_user();
  rid := private.room_id_by_code(p_code);
  perform private.my_participant_id(rid);
  select s.launched_at into launched from public.app_settings s;
  if launched is null or now() < launched or now() >= private.survey_end_at() then
    perform private.fail('ERR-SURVEY-001');
  end if;
  if not (p_q1 between 1 and 5 and p_q2 between 1 and 5 and p_q3 between 1 and 5 and p_q4 between 1 and 5) then
    perform private.fail('ERR-SURVEY-002');
  end if;
  insert into public.survey_receipts (room_id, user_id) values (rid, auth.uid()) on conflict do nothing;
  if not found then perform private.fail('ERR-SURVEY-002'); end if;
  insert into public.survey_responses (room_id, q1, q2, q3, q4) values (rid, p_q1, p_q2, p_q3, p_q4);
end $$;

-- 시즌 종료 일괄 삭제(REQ-PURGE-001). 브로드캐스트는 보내지 않는다(app.purging)
create function public.purge_season() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  rooms_n int;
  users_n int;
begin
  perform set_config('app.purging', 'on', true);
  delete from public.rooms;
  get diagnostics rooms_n = row_count;
  delete from auth.users where is_anonymous;
  get diagnostics users_n = row_count;
  return jsonb_build_object('deleted_rooms', rooms_n, 'deleted_users', users_n);
end $$;

-- ───────────── Realtime 브로드캐스트(PRD-API명세 Realtime 표) ─────────────

create function private.broadcast() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('app.purging', true) = 'on' then return null; end if;
  if tg_table_name = 'ornaments' then
    if tg_op = 'DELETE' then
      perform realtime.send(jsonb_build_object('id', old.id), 'ornament_delete', 'room:' || old.room_id, true);
    else
      perform realtime.send(to_jsonb(new), 'ornament_upsert', 'room:' || new.room_id, true);
    end if;
  elsif tg_table_name = 'rooms' then
    perform realtime.send(jsonb_build_object('lights_on', new.lights_on), 'lights', 'room:' || new.id, true);
  elsif tg_table_name = 'participants' then
    perform realtime.send(jsonb_build_object('id', new.id, 'nickname', new.nickname), 'participant_joined', 'room:' || new.room_id, true);
  end if;
  return null;
end $$;

create trigger ornaments_broadcast after insert or update or delete on public.ornaments
  for each row execute function private.broadcast();
create trigger rooms_lights_broadcast after update of lights_on on public.rooms
  for each row when (old.lights_on is distinct from new.lights_on) execute function private.broadcast();
create trigger participants_broadcast after insert on public.participants
  for each row execute function private.broadcast();

-- ───────────── 실행 권한(PRD-API명세 EXECUTE) ─────────────
-- Supabase 기본값은 새 함수 실행을 anon·authenticated에 준다. 전부 회수 후 필요한 것만 부여

revoke execute on all functions in schema public, private from public, anon, authenticated;
grant execute on function
  private.is_room_member(uuid), private.is_my_participant(uuid), private.room_id_from_topic(text)
  to authenticated;
grant execute on function public.get_room_gate(text) to anon, authenticated;
grant execute on function
  public.create_room(text, boolean),
  public.join_room(text, text, boolean),
  public.claim_reentry(text, text),
  public.get_my_reentry_token(text),
  public.regenerate_reentry_token(text),
  public.place_ornament(text, text, real, real, text),
  public.update_ornament(uuid, real, real, text),
  public.delete_ornament(uuid),
  public.toggle_lights(text, boolean),
  public.set_hidden(uuid, boolean),
  public.mark_co_presence(text),
  public.record_result_action(text, text),
  public.submit_survey(text, smallint, smallint, smallint, smallint)
  to authenticated;
grant execute on function public.purge_season() to service_role;
