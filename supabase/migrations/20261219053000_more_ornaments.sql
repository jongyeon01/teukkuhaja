-- 장식 카탈로그 6종 → 12종(DESIGN.md "장식 카탈로그", 사용자 결정 2026-12-19).
-- 클라이언트 ORNAMENT_KINDS(src/components/Ornament.tsx)와 같은 목록이어야 한다. 서버를 먼저 적용하고
-- 클라이언트를 배포한다: 반대 순서면 새 장식 놓기가 ERR-TREE-006으로 거부된다.
-- create or replace는 기존 실행 권한(회수 상태)을 그대로 둔다.
create or replace function private.check_ornament_input(p_kind text, p_x real, p_y real) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_kind is not null and p_kind not in (
    'ball', 'star', 'bell', 'cane', 'gift', 'sock',
    'snowman', 'cookie', 'hat', 'holly', 'mitten', 'snowflake'
  ) then
    perform private.fail('ERR-TREE-006');
  end if;
  if (p_x is not null and p_x not between 0 and 1) or (p_y is not null and p_y not between 0 and 1) then
    perform private.fail('ERR-TREE-006');
  end if;
end $$;
