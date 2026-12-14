"""OQ-018 금칙어 목록 정리.
사용: python3 -I build.py <원본 폴더> <출력 폴더>
원본 폴더에 doublems.md, yoon.json, ko_50k.txt가 있어야 한다(받는 방법: 보고서.md). 영어 검사는 macOS /usr/share/dict/words를 쓴다."""
import json, sys, unicodedata
D, OUT = sys.argv[1], sys.argv[2]

def norm(s):
    # PRD BR-007 판정 1항: 공백·구두점·기호 제거, 소문자. 문자(L)·숫자(N)만 남긴다.
    # 서버(private.normalize_for_ban)는 ASCII 밖 숫자를 지워 이 함수와 다르다. 차이로 무력화되는 항목은 REMOVE에 넣는다.
    s = unicodedata.normalize('NFC', s).lower()
    return ''.join(ch for ch in s if unicodedata.category(ch)[0] in 'LN')

dm = [l.strip() for l in open(f'{D}/doublems.md', encoding='utf-8') if l.strip()]
yo = json.load(open(f'{D}/yoon.json'))['badWords']
merged = {norm(w) for w in dm + yo if norm(w)}

REMOVE = {
  '1글자(일상 글자와 겹침)': '6 ⑥ ㅉ ㅏ ㅗ 品 昌 晶 덬 반 숨 앰 젖 쳐 좇',
  '숫자만': '108',
  '일상 한국어와 겹침': '아갈 카드 디저 자지 보지 호로 빠라 폰으로 양아 색할 짜지 벌려 보라니 스벨 쉐이 저까 빨아 꺼지 이년 미친 미쳤 미쳤나',
  # 서버 정규화(pg_c_utf8)는 ASCII 밖 숫자를 지워 'ｏｏ'가 되므로 입력과 일치할 수 없다. ASCII 'o6o'가 따로 있다
  '서버 정규화와 불일치(전각 숫자)': 'ｏ６ｏ',
  '일상 영어와 겹침': 'sm ex ass ero oral root noc lux zot alba tema info nomo clud pj teme pons jot master gore theme swap tachy pondo hidden jazi yasa ponz noode jazy jawe jasal bogy anal',
}
removed = {t: r for r, ts in REMOVE.items() for t in ts.split()}
missing = [t for t in removed if t not in merged]
assert not missing, missing
ban = sorted(merged - set(removed))
ALLOW = ('시발점 씨발라먹 새끼손가락 새끼발가락 십팔번 씹는 씹어 씹고 씹을 곱씹 이성애자 동성애자 양성애자 '
         '삐에로 피에로 바보짓 유방암 대걸레 전염병 마이애미 레즈비언 쓰레기통').split()
allow = sorted({norm(a) for a in ALLOW})

def banned(text):
    s = norm(text)
    spans = [(i, i+len(a)) for a in allow for i in range(len(s)) if s.startswith(a, i)]
    for t in ban:
        i = s.find(t)
        while i != -1:
            if not any(a <= i and i+len(t) <= b for a, b in spans):
                return t
            i = s.find(t, i+1)
    return None

open(f'{OUT}/ban.txt','w').write('\n'.join(ban)+'\n')
open(f'{OUT}/allow.txt','w').write('\n'.join(allow)+'\n')
open(f'{OUT}/removed.json','w').write(json.dumps(REMOVE, ensure_ascii=False, indent=1))
print(f'원본 합본 {len(merged)} → 삭제 {len(removed)} → ban {len(ban)}, allow {len(allow)}')

# 검증 1: 예문 (정상 기대 / 차단 기대)
OK = ['메리 크리스마스!','새해 복 많이 받아','시발점부터 다시 시작하자','수박씨 발라먹기','새끼손가락 걸고 약속',
      '미친듯이 행복하자','트리 미쳤다 너무 예뻐','반가워 얘들아','6개월 만이네','불이 꺼지면 다시 켜줘','가르쳐 줘서 고마워',
      '돌아갈 때 연락해','물어보지 말고 그냥 와','마이애미 가고 싶다','번호로 연락해','십팔번 불러줘','진짜지?','어색할 때 웃어',
      '고양아 안녕','이 년 동안 고마웠어','대걸레','Alex','class','hero','master','삐에로','쓰레기통 비우기','목숨 걸고 꾸밈',
      '여자지 남자지','디저트 먹자','핸드폰으로 찍자','아빠라고 불러','알바 끝나고 와']
BAD = ['씨발','ㅅㅂ','tlqkf','시 발','개.새.끼','18놈','씨8','병신아','좆같네','미친놈','보지털','호로새끼','꺼져','닥쳐',
       '지랄하네','개새끼야','fuck','니애미','엠창','썅년','존나 못생김','애미','느금마','sex','쉐이빙']
fp = [(s, banned(s)) for s in OK if banned(s)]
fn = [s for s in BAD if not banned(s)]
print('정상 예문', len(OK), '중 차단(오탐):', fp)
print('욕설 예문', len(BAD), '중 통과(미탐):', fn)

# 검증 2: 빈도 상위 50,000 한국어 단어 중 차단되는 단어 (욕설 활용형 포함 — 사람이 분류)
freq = [l.split()[0] for l in open(f'{D}/ko_50k.txt', encoding='utf-8')]
hits = [(w, banned(w)) for w in freq if banned(w) and norm(w) not in set(ban)]
print('빈도 5만 단어 중 차단(목록과 정확히 같은 단어 제외):', len(hits))
print('  ', ' '.join(f'{w}({t})' for w, t in hits))
# 검증 3: 영어 사전 3~8자
eng = {w.strip().lower() for w in open('/usr/share/dict/words') if 3 <= len(w.strip()) <= 8 and w.strip().isalpha()}
eh = sorted((w, banned(w)) for w in eng if banned(w) and w not in set(ban))
print('영어 사전(3~8자) 중 차단:', len(eh), eh[:60])
