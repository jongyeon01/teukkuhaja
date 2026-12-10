-- PRD-데이터모델(docs/prd/07_데이터모델.md)의 물리 스키마.
-- 모든 쓰기는 RPC(security definer)로만 한다. 클라이언트 역할의 쓰기 권한을 회수하고
-- 모든 테이블에 RLS를 켜 둔다. 읽기 정책은 PRD-권한매트릭스를 따라 별도 마이그레이션에서 추가한다.

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  -- 초대 링크 경로. 12자 base58(0·O·I·l 제외)
  code text not null unique check (code ~ '^[1-9A-HJ-NP-Za-km-z]{12}$'),
  created_at timestamptz not null default now(),
  lights_on boolean not null default false,
  lights_changed_at timestamptz,
  -- 판정 기록: 최초 동시 접속 도달 시각. 한 번 기록 후 불변(RPC가 보장)
  co_presence_at timestamptz
);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  -- [PII] 길이(보이는 글자 1~10자)는 DB가 셀 수 없어 RPC에서 검사한다(BR-005)
  nickname text not null,
  -- 정규화 키를 생성 열로 두어 RPC마다 같은 규칙을 다시 구현하지 않게 한다.
  -- pg_c_utf8: DB 로케일이 C여도 비ASCII 대소문자를 같은 규칙으로 바꾸기 위해 명시
  nickname_key text not null generated always as (lower(regexp_replace(nickname collate pg_c_utf8, '\s', '', 'g'))) stored,
  -- BR-004: 생년월일 대신 자기 신고 확인 시각만 남긴다
  age_confirmed_at timestamptz not null,
  -- 판정 기록: 최초 장식 등록 시각. 장식 삭제와 무관하게 불변
  first_ornament_at timestamptz,
  created_at timestamptz not null default now(),
  unique (room_id, nickname_key)
);

-- participants는 같은 방 참여자에게 읽히므로 재입장 토큰을 분리한다
create table public.participant_secrets (
  participant_id uuid primary key references public.participants (id) on delete cascade,
  reentry_token text not null unique,
  rotated_at timestamptz not null default now()
);

create table public.participant_sessions (
  participant_id uuid not null references public.participants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  room_id uuid not null references public.rooms (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (participant_id, user_id),
  -- 한 브라우저는 한 방에서 한 참여자
  unique (room_id, user_id)
);

create table public.ornaments (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  participant_id uuid not null references public.participants (id) on delete cascade,
  kind text not null check (kind ~ '^[a-z0-9_]{1,32}$'),
  -- 화면 크기와 무관하게 같은 위치에 보이도록 트리 영역 기준 상대 좌표
  x real not null,
  y real not null,
  -- [PII] 길이(1~100자)와 금칙어는 RPC에서 검사한다(BR-007)
  message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (x between 0 and 1 and y between 0 and 1)
);

create table public.hidden_ornaments (
  participant_id uuid not null references public.participants (id) on delete cascade,
  ornament_id uuid not null references public.ornaments (id) on delete cascade,
  primary key (participant_id, ornament_id)
);

create table public.result_actions (
  participant_id uuid not null references public.participants (id) on delete cascade,
  kind text not null check (kind in ('image_saved', 'result_shared')),
  room_id uuid not null references public.rooms (id) on delete cascade,
  -- 판정 기록: 참여자별 종류별 최초 1회
  created_at timestamptz not null default now(),
  primary key (participant_id, kind)
);

-- 응답과 접수 기록을 분리해 누가 어떤 답을 했는지 결합할 수 없게 한다(PLAN §11)
create table public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  q1 smallint not null check (q1 between 1 and 5),
  q2 smallint not null check (q2 between 1 and 5),
  q3 smallint not null check (q3 between 1 and 5),
  q4 smallint not null check (q4 between 1 and 5)
);

create table public.survey_receipts (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (room_id, user_id)
);

create table public.rate_limit_counters (
  user_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  window_start timestamptz not null,
  count int not null,
  primary key (user_id, action, window_start)
);

create table public.app_settings (
  id boolean primary key default true check (id),
  -- 출시 시각. 이 시각 이후 생성된 방만 판정 표본(BR-013)
  launched_at timestamptz
);
insert into public.app_settings default values;

create table public.banned_terms (
  term text primary key,
  kind text not null check (kind in ('ban', 'allow'))
);

create index participants_room_id_idx on public.participants (room_id);
create index participant_sessions_user_id_idx on public.participant_sessions (user_id);
create index ornaments_room_id_idx on public.ornaments (room_id);
create index ornaments_participant_id_idx on public.ornaments (participant_id);
create index survey_responses_room_id_idx on public.survey_responses (room_id);

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', t);
  end loop;
end $$;
