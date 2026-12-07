# GA4 향상된 측정 form_start / form_submit 실측 (헤드리스 브라우저 직접 실험)

실험일: 2026-12-07. 실 측정 ID `G-EGP32KRG6R`의 실제 gtag.js(googletagmanager.com에서 정상 로드, HTTP 200)를 사용했다.

**실험 환경과 차단 방식 (모든 항목의 근거)**
- Playwright 1.65.2 (npm) + Chromium 153.0.8010.12 (`chromium_headless_shell-1243`, 일부는 `chromium-1243`의 Google Chrome for Testing headless). Node 내장 http 서버(127.0.0.1, 임의 포트)로 `/t/ROOMCODE123` 경로에 테스트 HTML 제공.
- gtag.js 이외의 모든 외부 요청은 `context.route('**/*')`에서 캡처 후 `abort()`. 추가로 `--host-resolver-rules`로 `*.google-analytics.com`, `analytics.google.com`, `www.google.com`, `*.doubleclick.net`을 0.0.0.0으로 매핑해 이중 차단. 실제 GA 속성으로 데이터가 전송되지 않도록 했다.
- 교차 확인: `page/context.on('request')`, CDP `Network.requestWillBeSent`, 페이지 내 `navigator.sendBeacon`/`fetch`/`XMLHttpRequest`/`Image.src` 후킹(JS 레벨)을 함께 기록. 수집 요청은 모두 `fetch` 타입으로 나갔고(sendBeacon 호출은 관측되지 않음), route·request 이벤트·CDP 세 경로의 개수가 페이지 체류 중에는 일치했다. 단, 페이지 종료 시점의 `user_engagement`는 JS 후킹에서만 보였고 route/CDP에서는 보이지 않았다(종료 직전 요청은 route로 못 잡을 수 있음).
- 히트 버전: `v=2`, `gtm=45je6c21v9326531497za208zd9326531497xf1`(page_view), `...za200...`(그 외 이벤트), 한 회차는 `45je6c30h2v9326531497...`. 모든 히트는 `www.google-analytics.com/g/collect`와 `www.google.com/g/collect` 두 곳으로 같은 내용이 중복 전송됐다.
- 입력값은 `TYPEDVALUE_XYZ`, 버튼 텍스트는 `입장하기`, 입력 필드는 `<input type="text" name="nick" id="nick">`.
- 스크립트·원시 결과: `/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/` 의 `run.js`(변형 1~6), `run2.js`(JS/CDP 계측 재실험), `probe.js`(page_view 설정 무시 원인), `probe2.js`(iframe target 제출), `results.json`(run.js 원시 요청 URL/본문), `gtag.js`(실험 당시 내려받은 컨테이너 사본). 스크래치 경로라 재부팅 시 사라질 수 있다.

## 1. 액션 없는 폼의 form_destination에 페이지 경로(방 코드)가 들어가는가? 쿼리·프래그먼트는?

### Takeaway
들어간다. `action`이 없거나 `action=""`이면 `ep.form_destination`은 **포트·경로·쿼리·프래그먼트까지 포함한 현재 문서 전체 URL**이다(`#k=SECRETTOKEN` 포함). 같은 히트의 `dl`은 프래그먼트를 빼지만 form_destination은 빼지 않는다.

### Cited Findings
- 변형 1(`<form id="f1" name="joinForm" onsubmit="event.preventDefault()">`, 액션 없음): `en=form_start`, `ep.form_id=f1`, `ep.form_name=joinForm`, `ep.form_destination=http://127.0.0.1:56474/t/ROOMCODE123`, `epn.form_length=2`, `ep.first_field_id=nick`, `ep.first_field_name=nick`, `ep.first_field_type=text`, `epn.first_field_position=1`, `dl=http://127.0.0.1/t/ROOMCODE123`, `dr` 없음 — [실측 run.js / results.json](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/results.json)
- 변형 3(`action=""`): 변형 1과 동일하게 `ep.form_destination=http://127.0.0.1:<port>/t/ROOMCODE123`(form_name 미지정이라 `ep.form_name` 없음) — [실측 run.js](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/run.js)
- 변형 5(페이지 URL `/t/ROOMCODE123?x=1#k=SECRETTOKEN`): `ep.form_destination=http://127.0.0.1:56474/t/ROOMCODE123?x=1#k=SECRETTOKEN`, 반면 `dl=http://127.0.0.1/t/ROOMCODE123?x=1`(프래그먼트 제외) — [실측 run.js](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/run.js)
- 페이지가 유지되는 네이티브 제출(`target`이 iframe)에서 쿼리·프래그먼트 URL: `form_start`와 `form_submit` 둘 다 `ep.form_destination=http://127.0.0.1:56778/t/ROOMCODE123?x=1#k=SECRETTOKEN` — [실측 probe2.js 케이스 L](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/probe2.js)
- 변형 4·J(`action="/join"`): `ep.form_destination=http://127.0.0.1:56778/join` — 방 코드가 form_destination에서 빠진다(같은 히트의 `dl`에는 여전히 `/t/ROOMCODE123`) — [실측 probe2.js 케이스 J](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/probe2.js)
- gtag.js 폼 리스너 코드는 `form_destination`에 `gtm.elementUrl` 값을 넣는다(`"form_destination",[16,[15,"aO"],"gtm.elementUrl"]`) — [실험 당시 내려받은 gtag.js 사본](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/gtag.js)
- `dl`은 기본값일 때 포트가 빠진 형태(`http://127.0.0.1/t/...`)였지만 form_destination에는 포트가 남았다 — [실측 results.json](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/results.json)
- Google 공식 문서의 form_destination 정의는 "URL to which the form is being submitted" — [GA 도움말 9216061](https://support.google.com/analytics/answer/9216061?hl=en)

### Inferences
- `gtm.elementUrl`은 `form.action` 프로퍼티 값으로 보인다. HTML 명세상 action이 없거나 빈 값이면 `form.action`은 문서 URL(프래그먼트 포함)을 반환하므로 측정 결과와 맞는다. 이 설명은 추론이며 gtag.js 내부 매핑은 난독화돼 직접 확인하지 못했다.
- `/t/<방코드>` 페이지에 액션 없는 `<form>`이 있으면 사용자가 입력을 시작하는 순간 방 코드가, URL에 해시 토큰이 있으면 그 토큰까지 GA로 전송된다.
- 해당 폼에 명시적 `action`(방 코드가 없는 경로)을 주면 form_destination에서 방 코드는 빠지지만 `dl`에는 남는다. 따라서 `dl` 쪽 치환은 별도로 필요하다.

### Gaps
- React/Next.js에서 `<form action={serverAction}>`처럼 함수를 넘기는 경우의 `form.action` 값(React가 넣는 `javascript:` URL 등)은 실험하지 않았다.
- `<form>` 요소 없이 입력과 버튼만 있는 UI는 실험하지 않았다. 코드상 리스너는 `gtm.formInteract`/`gtm.formSubmit` 기반이므로 form_* 이벤트가 생기지 않을 것으로 추정하지만 미검증이다.

## 2. gtag('set','page_location')이 form_destination을 가리는가?

### Takeaway
가리지 않는다. `set`으로 `page_location`을 바꾸면 이후 히트의 `dl`은 바뀌지만 `ep.form_destination`은 원래 방 코드 URL 그대로다. 또 이 스트림의 Google 태그는 **페이지 코드의 `gtag('config', …)` 파라미터 자체를 무시**했다(`page_location`, `send_page_view:false` 모두 무시). 첫 자동 page_view는 실제 URL로 전송됐다.

### Cited Findings
- 변형 6(`gtag('set','page_location','http://127.0.0.1:PORT/t/:code')`를 config 앞에 호출): `form_start`의 `dl=http://127.0.0.1:56474/t/:code`, `ep.form_destination=http://127.0.0.1:56474/t/ROOMCODE123`. 첫 `page_view`의 `dl=http://127.0.0.1/t/ROOMCODE123`(치환 안 됨), 이후 `scroll`부터는 `dl=.../t/:code` — [실측 run.js / results.json](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/results.json)
- 객체 형태 `gtag('set',{page_location:…})`도 같았다. 첫 page_view는 원본 URL, form_start의 `dl`은 `:code`, `form_destination`은 원본 — [실측 run2.js 케이스 H](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/run2.js)
- 변형 6b(`gtag('config', ID, {page_location:'…/t/:code'})`): page_view·scroll·form_start 모두 `dl=http://127.0.0.1/t/ROOMCODE123`. config 파라미터가 전혀 반영되지 않았다 — [실측 run.js](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/run.js)
- `gtag('config', ID, {send_page_view:false})`만 호출해도 `page_view`가 전송됐다. **`gtag('config')`를 아예 호출하지 않아도** `page_view`와 `scroll`이 전송됐다 — [실측 probe.js](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/probe.js)
- `send_page_view:false` + 수동 `gtag('event','page_view',{page_location:'…/t/:code'})`: page_view가 두 번 나갔다(자동 1회 `dl=…/t/ROOMCODE123`, 수동 1회 `dl=…/t/:code`). 이후 form_start의 `dl`은 다시 원본 `…/t/ROOMCODE123`였다 — [실측 run2.js 케이스 G](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/run2.js)
- 실험 당시 내려받은 컨테이너 설정에 `{"function":"__dest_ga","vtp_destinationId":"G-EGP32KRG6R","vtp_ignoreDupeGtagConfigCalls":true,…}`가 있다. 즉 "Ignore duplicate instances of on-page configuration"이 켜져 있다 — [gtag.js 사본](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/gtag.js)
- Google 문서: 이 옵션을 켜면 "only the first config command will be processed, and subsequent config commands and settings for that Google tag will be ignored" — [Google tag management, Tag Manager Help 12329709](https://support.google.com/tagmanager/answer/12329709?hl=en-GB)
- 같은 컨테이너에 `__ccd_auto_redact`(`vtp_redactEmail:true`)가 있다. 리댁션 대상 파라미터 목록은 `["page_location","page_referrer","page_path","link_url","video_url","form_destination"]`이며 쿼리 파라미터 리댁션 목록(`redactQueryParams`)을 사용한다 — [gtag.js 사본](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/gtag.js)
- 컨테이너 설정 `vtp_enableHistoryEvents:true`가 보인다 — [gtag.js 사본](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/gtag.js)

### Inferences
- `?id=G-EGP32KRG6R`로 로드된 Google 태그는 자체 설정으로 destination을 먼저 구성하고 page_view를 보내는 것으로 보인다. 그러면 페이지 코드의 첫 `gtag('config')`가 "중복"으로 처리돼 무시된다. Google 문서는 "첫 config만 처리"라고만 적고 있고, 실측은 페이지 코드의 첫 config도 무시됐다. 이 해석은 추론이며, 관리 화면에서 해당 옵션을 끄고 재측정하지는 않았다.
- 따라서 이 옵션이 켜진 상태에서는 "config에서 send_page_view:false + 수동 page_view로 page_location 치환"이 동작하지 않는다. 방 코드가 든 page_view가 그대로 나간다. `gtag('set', …)`은 첫 page_view 이후 이벤트에만 적용됐다.
- GA4 데이터 리댁션(쿼리 파라미터)은 form_destination의 **쿼리 값**만 가릴 수 있다. 경로의 방 코드나 프래그먼트는 대상이 아닐 가능성이 높다(코드 구조상 추론, 미검증).
- `vtp_enableHistoryEvents:true`는 "페이지 변경 기반 브라우저 기록 이벤트 OFF"라는 전제와 맞지 않을 수 있다. 다만 이 플래그가 해당 토글을 뜻하는지는 확인하지 못했다. 이번 실험은 history 변경을 일으키지 않았으므로 영향이 측정되지 않았다.

### Gaps
- 관리 화면에서 "Ignore duplicate instances of on-page configuration"을 끄면 config의 page_location/send_page_view가 반영되는지는 실측하지 않았다(GA 설정 변경 권한·범위 밖).
- 이벤트 단위로 `form_destination`을 덮어쓰거나 제거하는 방법(예: 리댁션 설정, 향상된 측정 폼 상호작용 OFF)은 실측하지 않았다.

## 3. preventDefault가 form_submit을 막는가?

### Takeaway
막는다. `onsubmit`에서 `event.preventDefault()`를 호출하면 dataLayer에 `gtm.formSubmit`은 생기지만 `form_submit` 히트는 나가지 않는다(form_start는 나감). 페이지 전체가 이동하는 네이티브 제출에서는 이번 헤드리스 환경에서 `form_start`와 `form_submit`이 **둘 다** 관측되지 않았다. 페이지가 유지되는 네이티브 제출(iframe target)에서만 둘 다 관측됐다.

### Cited Findings
- 변형 1·3·5·6과 C/D/K(preventDefault, headless shell과 Chrome for Testing 모두): 이벤트는 `page_view, scroll, form_start`뿐이고 `form_submit`은 없었다. JS 후킹 기준 submit 이벤트의 window 버블 단계에서 `defaultPrevented=true` — [실측 run.js, run2.js, probe2.js](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/run2.js)
- 케이스 K(preventDefault): `window.dataLayer` 이벤트는 `js,config,gtm.dom,gtm.scrollDepth,gtm.load,gtm.formInteract,gtm.formSubmit`(gtm.formSubmit 존재)이나 수집 히트에 form_submit은 없었다 — [실측 probe2.js](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/probe2.js)
- 케이스 I/J/L(네이티브 제출, `target`이 iframe이라 상위 페이지 유지): `form_start`(`_et≈6000`)와 `form_submit`(`_et=1~2`)이 모두 전송됐다. form_submit 파라미터는 `ep.form_id`, `ep.form_name`(있을 때), `ep.form_destination`뿐이었고 `form_submit_text`와 `form_length`는 없었다(버튼 텍스트 `입장하기`였음에도) — [실측 probe2.js](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/probe2.js)
- 변형 2·4와 A/B/E/F(상위 페이지가 이동하는 네이티브 제출, 클릭·Enter, headless shell·Chrome for Testing): 제출 전후 어느 경로(route, request 이벤트, CDP, JS 후킹)에도 form_start/form_submit 히트가 없었다. 다음 페이지의 page_view만 기록됐다 — [실측 run2.js](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/run2.js)
- gtag.js 폼 리스너 등록 인자는 `{"checkValidation":false,"waitForTags":false}`이다. form_start는 비-AW destination에 대해 `deferrable: true`로 처리된다 — [gtag.js 사본](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/gtag.js)
- Google 문서는 form_submit을 "when the user submits a form"이라고만 설명하고, 발생하지 않는 조건은 적지 않는다 — [GA 도움말 9216061](https://support.google.com/analytics/answer/9216061?hl=en)

### Inferences
- form_start가 지연(deferrable) 배치되고 `waitForTags:false`이므로, 상위 문서가 즉시 이동하면 배치가 전송되기 전에 사라지는 것으로 보인다. 실제 사용자 브라우저(비헤드리스, pagehide flush)에서는 다를 수 있다(추론).
- SPA에서 흔한 `preventDefault` + JS 처리 패턴에서는 form_submit이 발생하지 않는다. 하지만 **form_start는 발생하고 그 form_destination에 방 코드가 들어간다.** 따라서 preventDefault는 유출 방지책이 아니다.

### Gaps
- 헤드풀 Chrome과 Safari·Firefox, 모바일 브라우저의 페이지 이탈 시 flush 동작은 실험하지 않았다.
- `form.requestSubmit()`, React 이벤트 위임 환경의 동작은 실험하지 않았다.

## 4. 입력값이 전송되는가?

### Takeaway
form_* 이벤트 파라미터에는 입력값이 들어가지 않는다(필드 id/name/type/위치만). 다만 **GET 방식 네이티브 제출로 입력값이 URL 쿼리가 되면**, gtag가 로드된 다음 페이지의 `dl`/`dr`, 그리고 그 URL에서 발생한 form_destination으로 입력값이 전송된다.

### Cited Findings
- preventDefault 변형(1·3·5·6·6b) 전체 요청 본문·URL에서 `TYPEDVALUE_XYZ` 검색 결과는 `false`였다 — [실측 run.js 출력](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/run.js)
- form_start 파라미터는 `form_id, form_name, form_destination, form_length, first_field_id, first_field_name, first_field_type, first_field_position`이다(코드와 실측 일치) — [gtag.js 사본](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/gtag.js), [실측 probe2.js](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/probe2.js)
- 변형 2(액션 없음, 네이티브 GET 제출): 다음 페이지 `page_view`의 `dl=http://127.0.0.1/t/ROOMCODE123?nick=TYPEDVALUE_XYZ`, `dr=http://127.0.0.1:56474/t/ROOMCODE123` — [실측 results.json](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/results.json)
- 변형 4(`action="/join"` GET): 다음 페이지 `dl=http://127.0.0.1/join?nick=TYPEDVALUE_XYZ`, `dr=…/t/ROOMCODE123` — [실측 results.json](/private/tmp/claude-501/s/403856401153/scratchpad/ga4-form-test/results.json)

### Inferences
- 입력값이 새는 경로는 form 이벤트가 아니라 "GET 제출로 URL이 바뀐 뒤의 page_view"다. preventDefault나 POST 처리로 URL에 값이 붙지 않게 하면 이 경로는 생기지 않는다(추론, POST는 미실험).
- I/L 케이스의 두 번째 page_view(`?nick=TYPEDVALUE_XYZ`)는 iframe이 같은 gtag 페이지를 로드해서 생긴 실험 부산물이다. 다만 같은 메커니즘을 보여 준다.

### Gaps
- `method="post"` 네이티브 제출은 실험하지 않았다.
- 서버 측(GA 수집 서버)에서 form_destination의 프래그먼트를 저장하는지, 리포트에 노출하는지는 전송을 차단했으므로 확인하지 못했다. 이번 결과는 브라우저가 **보내는** 값까지만 증명한다.
