# gtag.js 향상된 측정 "양식 상호작용"의 form_destination 등 파라미터 계산 방식 (배포 코드 분석)

분석 대상 및 출처 표기 규칙
- 대상: `https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R`를 2026-12-07 12:24:17 GMT(응답 `date` 헤더)에 curl로 내려받은 545,310바이트 파일. SHA-256 `1a1c671b8f53860484d32a1828b68018ebdd501d57188978b55ecda3221e2ed0`. 로컬 사본: `/private/tmp/claude-501/s/403856401153/scratchpad/gtag-research/gtag.js` (scratchpad라 재부팅 시 사라질 수 있음).
- 버전 표기: 파일 상단 `"resource": {"version":"1"}`(컨테이너 리소스 버전), 내장 설정 객체의 `"14":"6c21"`(런타임이 수집 요청 `&rv=`에 넣는 값 `D(14)`로 쓰는 릴리스 식별자로 보임 — 추정). 명시적인 "gtag 버전 X.Y" 문자열은 찾지 못했다.
- 코드 인용 뒤의 `@오프셋`은 위 파일에서의 문자 오프셋. 출처 링크 `[gtag.js]`는 모두 위 URL이며, 이 URL은 요청 시점마다 다른 코드를 줄 수 있다(`cache-control: private, max-age=900`).
- 수집 엔드포인트(collect)에는 요청을 보내지 않았고, 코드를 Node 등에서 실행하지 않았다. 아래 "사실"은 정적 읽기 결과이며 브라우저 실측은 하지 않았다.

## Q1. form_destination은 어디서 설정되며, `form.action` 속성(IDL)인가 `getAttribute('action')`인가?

### Takeaway
form_destination은 dataLayer 이벤트 값 `gtm.elementUrl`을 그대로 옮긴 것이고, `gtm.elementUrl`은 `form.action` **DOM 프로퍼티(IDL)** 값이다(`getAttribute('action')` 아님). 따라서 (a) action 속성이 없거나 (b) `action=""`이면 HTML 명세상 **문서의 현재 URL 전체**(쿼리·프래그먼트 포함)가 form_destination이 된다.

### Cited Findings
- 향상된 측정 모듈 `__module_ccdEmFormListener`가 form_start/form_submit 이벤트 파라미터를 dataLayer 이벤트 필드에서 매핑한다. form_submit 쪽 인용(@66155):
  `"form_id",[16,[15,"aO"],"gtm.elementId"],"form_name",[16,[15,"aO"],"gtm.interactedFormName"],"form_destination",[16,[15,"aO"],"gtm.elementUrl"],"form_length",[16,[15,"aO"],"gtm.interactedFormLength"],"form_submit_text",[16,[15,"aO"],"gtm.formSubmitElementText"]`
  form_start 쪽(@65385)도 `form_destination ← gtm.elementUrl`이며 추가로 `first_field_id/name/type/position`을 넣는다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- 파일 전체에서 문자열 `form_destination`은 4회만 등장한다: ① 위 두 매핑(@65385, @66155), ② 파라미터 제거용 `setHitData("form_destination", undefined)`(@50772, includeParams가 false일 때만), ③ 자동 마스킹 템플릿의 URL형 키 목록(@8535). page_location 등 다른 값에서 form_destination을 만드는 경로는 없다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- form_submit의 `gtm.elementUrl` 계산(네이티브 코드 `pM`, @430231 부근):
  `var h=pI(a,"gtm.formSubmit",g),k=a.action;k&&k.tagName&&(k=a.cloneNode(!1).action);...if(k==="https://www.facebook.com/tr/")return Q(122),!0;h["gtm.elementUrl"]=k;h["gtm.formCanceled"]=c;`
  → `a`는 form 요소, 값은 `a.action`(IDL 프로퍼티). `k.tagName`이 있으면(즉 `<input name="action">` 같은 하위 컨트롤이 `form.action`을 가린 경우) 자식 없이 얕은 복제한 form의 `.action`을 다시 읽는다. action이 정확히 `https://www.facebook.com/tr/`이면 이벤트를 만들지 않는다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- form_start의 `gtm.elementUrl` 계산(네이티브 코드 `lM`, @428339 부근):
  `e=pI(c,"gtm.formInteract",b),f=c.action;f&&f.tagName&&(f=c.cloneNode(!1).action);e["gtm.elementUrl"]=f;` — 같은 방식 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- 공통 이벤트 객체 생성기 `pI`도 먼저 `d["gtm.elementUrl"]=(a.attributes&&a.attributes.formaction?a.formAction:"")||a.action||vd(a,"href")||...`로 값을 넣지만(@388363), 폼 경로에서는 위 코드가 곧바로 `a.action` 값으로 덮어쓴다. `getAttribute("action")`이 등장하는 곳(@431503 등)은 제출 버튼의 `formaction`을 임시 적용했다가 복원하는 코드뿐이며 form_destination 계산에는 쓰이지 않는다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- WHATWG HTML: "The action getter steps are: Let attribute be this's action attribute. If attribute is null or attribute's value is the empty string, then return this's node document's URL. Let urlString be the result of encoding-parsing-and-serializing a URL given attribute's value, relative to …" — [HTML Standard, form-control-infrastructure (dom-fs-action)](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#dom-fs-action)
- 같은 명세의 제출 알고리즘 정의는 "the empty string"을 쓰지만("The action of an element is … the value of its form owner's action attribute, if it has one, or else the empty string"), 이는 실제 제출 처리용 개념이고 gtag가 읽는 것은 위 IDL getter다 — [HTML Standard](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html)
- 버튼의 `formaction`은 form_destination에 반영되지 않는다: `pM`은 form 요소의 `a.action`만 읽고, `formaction`은 실제 `form.submit()` 재호출 직전에 form에 임시로 적용될 뿐이다(@431098~431900) — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)

### Inferences
- (a) `<form>`에 action 없음, (b) `<form action="">` → form_destination = 이벤트 시점의 `document.URL`. 문서 URL은 `history.pushState`/해시 이동으로 갱신되므로 SPA에서는 **제출 시점의 현재 주소**(초기 로드 주소 아님)가 들어간다고 본다(브라우저 실측 안 함).
- (c) React/Next.js `onSubmit` + `preventDefault()` 폼: action 속성을 지정하지 않았다면 (a)와 같아 값은 문서 URL. 단 Q3대로 GA4에서는 form_submit 자체가 전송되지 않는다.
- (c') React 19 `<form action={함수}>`: 설치된 react-dom 19.3.1은 함수 action에 대해 `domElement.setAttribute(key, "javascript:throw new Error('A React form was unexpectedly submitted. …')")`를 설정한다(`node_modules/react-dom/cjs/react-dom-client.development.js` 21757행, production 14461행). 따라서 이 경우 `form.action`은 이 `javascript:` 문자열(직렬화된 형태)이 될 것으로 추정한다. 또한 같은 파일 production 13643행 부근에서 React가 함수 action이면 `event.preventDefault()`를 호출하므로 GA4 form_submit은 Q3 경로로 버려진다.
- (d) 쿼리스트링·프래그먼트: IDL getter는 문서 URL 또는 action 속성을 절대 URL로 직렬화한 값을 돌려주므로, 원본에 쿼리·`#…`가 있으면 그대로 포함된다. gtag 쪽에서 이를 자르는 코드는 없다(마스킹은 Q2 참고). URL 직렬화가 기본적으로 프래그먼트를 포함한다는 점은 [URL Standard의 URL serializer](https://url.spec.whatwg.org/#concept-url-serializer)("exclude fragment"가 기본 false) 기준의 추론이며 이번 작업에서 그 페이지를 직접 대조하지는 않았다.

### Gaps
- 브라우저에서 실제 전송되는 `ep.form_destination` 값을 실측하지 않았다(지시상 collect 요청 금지 + 실행 금지).
- 문서 URL에 이미 토큰 같은 민감값을 담은 프래그먼트가 있을 때 GA 서버 측에서 추가 가공하는지는 코드로 확인할 수 없다.

## Q2. form_destination이 URL 마스킹/정리 과정을 거치는가? `gtag('set','page_location',…)`의 영향은?

### Takeaway
클라이언트 코드에서 form_destination에 적용되는 가공은 `__ccd_auto_redact` 템플릿의 **이메일 패턴 마스킹**과(설정 시) **지정 쿼리 파라미터 값 마스킹**뿐이다. 이 컨테이너는 `redactEmail:true`만 켜져 있고 `redactQueryParams`는 없으므로, 이메일 형태가 아닌 쿼리·프래그먼트는 그대로 전송된다. page_location 설정은 form_destination 계산 경로에 들어가지 않는다.

### Cited Findings
- 컨테이너 태그 설정: `{"function":"__ccd_auto_redact","priority":1,"vtp_redactEmail":true,"vtp_instanceDestinationId":"G-EGP32KRG6R","tag_id":10}` — `vtp_redactQueryParams` 없음 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- 마스킹 템플릿이 URL형으로 다루는 키 목록(@8535): `[52,"p",[7,"page_location","page_referrer","page_path","link_url","video_url","form_destination"]]`, 치환 문자열 `"(redacted)"`, 이메일 정규식 `"[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}"`(gi) 및 인코딩된 형태 `([A-Z0-9._-]|%25|%2B)+%40[A-Z0-9.-]+\.[A-Z]{2,}` — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- 동작: `redactEmail`이면 모든 hit 키를 돌며 값 전체 문자열에 이메일 정규식을 `(redacted)`로 치환하고, URL형 키는 `parseUrl` 후 `search` 부분의 인코딩된 이메일도 치환한 뒤 `protocol//host + pathname + search + hash`로 재조립한다(`aA` 함수: `[36,[0,[0,[0,[15,"aH"],[17,[15,"aF"],"pathname"]],[17,[15,"aF"],"search"]],[17,[15,"aF"],"hash"]]]`). 즉 **hash는 재조립 시에도 유지**된다. `redactQueryParams`가 있을 때만 목록의 각 파라미터 값을 `([?&]이름=)([^&]*)` → `$1(redacted)`로 바꾼다. 두 설정 모두 없으면 즉시 `gtmOnSuccess`로 빠진다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- form_destination이 page_location에서 파생되는 코드는 없다(Q1의 4개 등장 위치가 전부). 마스킹 템플릿도 page_location과 form_destination을 각자 독립된 hit 키로 처리한다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)

### Inferences
- `gtag('set','page_location', 정리된URL)`이나 `gtag('config', …, {page_location})`로 page_view 주소를 정리해도, form_start/form_submit의 form_destination에는 DOM에서 읽은 원래 문서 URL(토큰 포함 가능)이 그대로 들어간다. 이는 "page_location 덮어쓰기 경로가 form_destination 계산에 연결되어 있지 않다"는 코드 부재 근거에 기반한 추론이다(실측 안 함).
- 프래그먼트에 이메일 형태가 아닌 비밀값(예: 초대 토큰)이 있으면 클라이언트 측 마스킹으로는 지워지지 않는다. 관리 화면에서 "쿼리 파라미터 마스킹"을 켜도 `search`만 대상이고 hash는 대상이 아니다.
- 대응책 후보(의견): 폼에 프래그먼트가 없는 명시적 `action` 속성을 주거나, 스트림 설정에서 양식 상호작용을 끄거나, 해시 토큰을 읽은 즉시 `history.replaceState`로 제거하는 방식. 단 `action`을 주면 JS 비활성 시 실제 제출 대상이 바뀌므로 별도 검토 필요.

### Gaps
- 서버 측(GA 수집 백엔드)에서 form_destination에 추가 정규화가 있는지는 클라이언트 코드로 알 수 없다.
- 관리 화면의 "데이터 마스킹" 설정이 이 템플릿의 `vtp_redactQueryParams`로만 내려오는지(다른 경로 없음)는 이 한 컨테이너만 보고 단정할 수 없다.

## Q3. 어떤 DOM 이벤트가 form_start/form_submit을 일으키며, 페이지의 `preventDefault()`는 form_submit을 막는가?

### Takeaway
form_start는 `document`의 버블 단계 `change` 리스너로, form_submit은 `document`의 버블 단계 `submit` 리스너와 `HTMLFormElement.prototype.submit` 덮어쓰기로 잡는다. 페이지가 `preventDefault()`한 제출은 `gtm.formCanceled=true`로 표시되고, GA4(G-) 대상에서는 기본값(`skipValidation` 미지정)일 때 **form_submit이 폐기(abort)되어 전송되지 않는다**.

### Cited Findings
- form_start 트리거(`internal.enableAutoEventOnFormInteraction`, `oM`): `fd(C,"change",function(t){for(var u=0;u<h.length;u++)h[u](t)})` — `fd(a,b,c,d)`는 `a.addEventListener(b,c,!!d)`이므로 **document, 버블 단계, `change` 이벤트만**. `input`/`focus`/`click`은 쓰지 않는다. 이벤트 대상의 폼은 `tI`로 찾는다(`a.form` 또는 최대 100단계 위 조상 `form`). 리스너 등록 시 interval 인자가 없으므로(`["f"]` 호출) 지연 없이 즉시 `gtm.formInteract`를 push한다. `pagehide` 시 대기 중인 항목을 flush한다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- form_start 중복 제거: `[52,"aQ",[16,[15,"aO"],"gtm.elementId"]],[22,[16,[15,"aG"],[15,"aQ"]],[46,[36]]],[43,[15,"aG"],[15,"aQ"],true]` — 폼의 id(`gtm.elementId`) 키로 리스너 생애 동안 1회만 보낸다. `gtm.elementId`는 `a.for||kd(a,"id")||""`(id 속성, 없으면 빈 문자열) — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- form_submit 처리 함수 `aJ`는 먼저 `["aH",[15,"aO"],[44]]`로 form_start 처리 함수를 호출한다(아직 form_start를 안 보낸 폼이면 제출 시 form_start도 함께 생성) — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- form_submit 트리거(`sM`, @431098 부근): `fd(C,"submit",function(c){var d=c.target;...var e=c.defaultPrevented||c.returnValue===!1,f=rM(d)&&!e,...;if(pM(d,…,e,f,g))…},!1)` — document, **버블 단계(`!1`)**. 또 `HTMLFormElement.prototype.submit=function(){…pM(c,…,!1,rM(c))…}`로 프로그래밍 방식 `form.submit()`(submit 이벤트가 발생하지 않음)도 잡는다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- `pM`의 세 번째 인자 `c`가 취소 여부이며 `h["gtm.formCanceled"]=c`로 기록된다. 취소된 제출은 `kI("fsl","nv.ids")` 목록(checkValidation=false로 등록된 리스너)에만 전달되는데, 향상된 측정 리스너는 `["g",[8,"checkValidation",false,"waitForTags",false]]`로 등록하므로 취소된 제출도 이벤트로 받는다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- 리스너 모듈은 `[22,[16,[15,"aP"],"gtm.formCanceled"],[46,[53,[43,[15,"aQ"],[17,[15,"p"],"AP"],true]]]]`로 메타데이터 `AP`(= metadataSchema의 `"form_event_canceled"`)를 true로 설정한다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- `__module_ccdEmFormActivity`: `[52,"u",[20,[2,[15,"r"],"indexOf",[7,"AW-"]],0]],[22,[20,[15,"s"],[44]],[46,[53,[3,"s",[15,"u"]]]]]` (s=skipValidation, 미지정이면 "대상 ID가 AW-로 시작하는가") 그리고 `[22,[1,[28,[15,"s"]],[2,[15,"v"],"getMetadata",[7,[17,[15,"d"],"AP"]]]],[46,[53,[2,[15,"v"],"abort",[7]],[36]]]]` — **skipValidation이 거짓이고 취소 표시가 있으면 hit을 abort**. 이 검사는 form_start/form_submit/button_click 모두에 적용된다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- 이 컨테이너의 `__ccd_em_form` 태그 설정은 `{"vtp_includeParams":true,"vtp_instanceDestinationId":"G-EGP32KRG6R"}`뿐으로 `vtp_skipValidation`이 없다 → G- 대상이므로 s=false → 취소된 제출의 form_submit은 버려진다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- 제출 버튼 요구 여부: gtag의 submit 경로는 `submit` 이벤트 대상(form)만 보고 버튼 존재를 검사하지 않는다. 별도의 `click` 리스너는 `type`이 submit/image이고 `name`과 `value` 속성이 있는 버튼만 기억해 두었다가 `form_submit_text`와 재제출 시 hidden input 복원에 쓴다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- React 19.3.1(이 프로젝트 설치본)은 함수 `action`일 때 `event.preventDefault()`를 호출한다(`node_modules/react-dom/cjs/react-dom-client.production.js` 13643행 부근: `else "function" === typeof action && (event.preventDefault(), …`) — 프로젝트 로컬 파일(외부 URL 없음)

### Inferences
- React 17+는 이벤트를 루트 컨테이너에 위임하므로 페이지의 `onSubmit` 핸들러는 버블 단계에서 document보다 먼저 실행되고, gtag 리스너가 볼 때 이미 `defaultPrevented=true`다. 따라서 Next.js/React의 일반적인 `onSubmit={e => { e.preventDefault(); … }}` 폼, 그리고 React 19 `action={fn}` 폼은 **GA4 form_submit이 전송되지 않는다**고 본다. (React 루트 위임 순서는 이번에 코드로 재확인하지 않은 일반 지식.)
- 같은 이유로, change 이벤트 없이 바로 제출된(예: 값 입력 후 blur 전에 Enter) 취소된 폼은 제출 시 생성된 form_start도 같은 abort 검사에 걸려 버려지고, 그 폼 id는 이미 "전송함"으로 기록되어 이후 form_start도 나오지 않는다(코드 흐름상 추론).
- `<input>`의 `change`는 텍스트 필드에서 값이 바뀐 뒤 포커스를 잃을 때 발생하므로, form_start는 "첫 필드 입력 후 blur" 시점에 나간다. 제어 컴포넌트에서 React의 `onChange`(실제로는 `input` 이벤트)와 무관하게 네이티브 `change`가 발생해야 한다.
- id 없는 폼은 모두 `gtm.elementId=""` 키를 공유하므로 페이지(리스너 생애)당 form_start가 한 번만 나간다. SPA 라우팅으로 리스너가 재생성되지 않으므로 클라이언트 라우팅 후에도 중복 제거 상태가 유지된다고 본다.
- 부수효과: form_start 경로는 폼과 필드에 `data-gtm-form-interact-id`, `data-gtm-form-interact-field-id` 데이터 속성을 써 넣는다(`kM`의 `a.dataset[b]=d`).

### Gaps
- 기능 플래그(`h(i.AQ)`, `h(i.BC)`, `h(i.DU)` 등)의 런타임 값은 서버 실험 설정에 따라 달라져 정적 분석으로 확정하지 못했다. 이 플래그들은 click/button_click 및 일부 메타데이터 경로에 관여하며, 위 abort 검사 자체는 플래그와 무관하다.
- 브라우저별로 submit 버튼이 없는 폼에서 Enter(암묵적 제출)가 submit 이벤트를 발생시키는지는 HTML 명세의 implicit submission 규칙에 따르며 이번에 확인하지 않았다.

## Q4. form_id, form_name, form_submit_text, form_length 값

### Takeaway
form_id = 폼의 `id` 속성(없으면 `""`), form_name = `getAttribute("name")`(없으면 미설정), form_length = `form.length`(폼 컨트롤 수, form_start 경로에서만 설정 확인), form_submit_text = 기억된 제출 버튼의 `.value`(버튼 텍스트 아님).

### Cited Findings
- form_id ← `gtm.elementId` = `a.for||kd(a,"id")||""`; `kd(a,b)`는 `a.attributes[b].value`를 읽는다(@388363, `function kd`) — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- form_name ← `gtm.interactedFormName` = `c.getAttribute("name")!=null?c.getAttribute("name"):void 0`(form_start), 제출 경로는 `a.getAttribute("name")!=null&&(h["gtm.interactedFormName"]=…)` — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- form_length ← `gtm.interactedFormLength` = `c.length`는 form_start 경로(`lM`)에서만 설정된다. 제출 경로 `pM`은 이 키를 설정하지 않는다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- form_submit_text ← `gtm.formSubmitElementText` = `e.value`이며 `e`는 click 리스너가 저장한 버튼: `(e.type==="submit"||e.type==="image")&&e.name&&kd(e,"value")` 조건을 만족해야 저장된다 — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)
- `includeParams`가 false면 `__module_ccdEmFormActivity`가 form_id/form_name/form_destination/form_length/form_submit_text/first_field_*를 모두 `undefined`로 지운다. 이 컨테이너는 `vtp_includeParams:true` — [gtag.js](https://www.googletagmanager.com/gtag/js?id=G-EGP32KRG6R)

### Inferences
- `<button type="submit">보내기</button>`처럼 name/value 없는 일반 버튼이면 form_submit_text는 비어 있다(버튼 innerText를 쓰지 않음).
- form_submit의 form_length는 대개 비어 있을 것으로 본다(제출 이벤트 객체에 키가 없음).

### Gaps
- `internal.addDataLayerEventListener` 콜백이 받는 `aO`가 push된 이벤트 객체 자체인지, 이전 이벤트 값이 병합된 dataLayer 모델인지 확인하지 못했다. 후자라면 form_submit의 form_length 등에 직전 `gtm.formInteract` 값이 남아 있을 수 있다.
- 빈 문자열 form_id가 실제 전송 hit에서 생략되는지 확인하지 못했다.
