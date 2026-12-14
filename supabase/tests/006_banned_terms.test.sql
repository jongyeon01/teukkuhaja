-- 금칙어 목록 시드와 판정(BR-007, TC-TREE-004-03).
-- 예문은 docs/research/금칙어-목록/build.py의 OK(정상 33)·BAD(욕설 25)와 같다. 그쪽을 바꾸면 여기도 같이 바꾼다.
begin;
select plan(5);

select is((select count(*)::int from public.banned_terms where kind = 'ban'), 3896, 'ban 항목 수');
select is((select count(*)::int from public.banned_terms where kind = 'allow'), 22, 'allow 항목 수');

-- 정규화되지 않은 항목은 정규화된 입력과 절대 일치하지 않아 조용히 무력화된다
select is_empty(
  $$select term from public.banned_terms where private.normalize_for_ban(term) <> term$$,
  '모든 항목이 정규화된 형태');

-- 실패 시 어느 예문이 틀렸는지 보이도록 개수 대신 목록을 비교한다
select is_empty(
  $$select s from unnest(array[
    '메리 크리스마스!','새해 복 많이 받아','시발점부터 다시 시작하자','수박씨 발라먹기','새끼손가락 걸고 약속',
    '미친듯이 행복하자','트리 미쳤다 너무 예뻐','반가워 얘들아','6개월 만이네','불이 꺼지면 다시 켜줘','가르쳐 줘서 고마워',
    '돌아갈 때 연락해','물어보지 말고 그냥 와','마이애미 가고 싶다','번호로 연락해','십팔번 불러줘','진짜지?','어색할 때 웃어',
    '고양아 안녕','이 년 동안 고마웠어','대걸레','Alex','class','hero','master','삐에로','쓰레기통 비우기','목숨 걸고 꾸밈',
    '여자지 남자지','디저트 먹자','핸드폰으로 찍자','아빠라고 불러','알바 끝나고 와'
  ]) s where private.is_banned(s)$$,
  '정상 예문 33개 전부 허용(오탐 0)');

select is_empty(
  $$select s from unnest(array[
    '씨발','ㅅㅂ','tlqkf','시 발','개.새.끼','18놈','씨8','병신아','좆같네','미친놈','보지털','호로새끼','꺼져','닥쳐',
    '지랄하네','개새끼야','fuck','니애미','엠창','썅년','존나 못생김','애미','느금마','sex','쉐이빙'
  ]) s where not private.is_banned(s)$$,
  '욕설 예문 25개 전부 거부(미탐 0)');

select * from finish();
rollback;
