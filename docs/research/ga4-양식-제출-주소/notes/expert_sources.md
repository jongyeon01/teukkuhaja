# GA4 향상된 측정 양식 상호작용 `form_destination` — 공식 문서·전문가 출처 조사

조사일: 2026-12-07. 인용문은 원문(영어) 그대로 두었다. WebFetch는 페이지를 요약 모델로 변환해 돌려주므로 인용 문구는 실제 페이지와 일부 단어가 다를 수 있다(12131703 페이지는 변환 결과에서 짧은 단어가 빠져 있었다). 출처 등급: [공식] = Google 문서, [실무자] = 실무 전문가 블로그, [표준] = WHATWG HTML 표준, [이슈] = GitHub 이슈, [추론] = 이 조사자가 도출한 결론.

## Q1. 공식 문서에서 `form_destination`은 무엇인가

### Takeaway
Google 공식 문서는 `form_destination`을 "URL to which the form is being submitted"라고 한 줄로만 정의한다. `action` 속성이 없을 때 어떤 값이 들어가는지, 쿼리 문자열이나 해시(fragment)가 포함되는지는 어느 공식 문서에도 나와 있지 않다.

### Cited Findings
- [공식] `form_start`는 "the first time a user interacts with a form in a session", `form_submit`은 "when the user submits a form"에 발생한다. `form_destination`은 두 이벤트에 모두 붙으며 정의는 "URL to which the form is being submitted"이다. `form_id`와 `form_name`은 `<form>` 요소의 HTML id/name 속성이고, `form_submit_text`는 "text of the submit button, if present"이다. — [Enhanced measurement events (9216061)](https://support.google.com/analytics/answer/9216061?hl=en)
- [공식] 같은 페이지에 따르면 이벤트 유형은 기본값이 모두 켜짐이다("By default, all event types are enabled."). Google tag을 쓰는 경우에는 태그 설정에서도 해당 유형의 자동 이벤트 감지가 켜져 있어야 한다. — [9216061](https://support.google.com/analytics/answer/9216061?hl=en)
- [공식] 자동 수집 이벤트 목록에서 `form_start`와 `form_submit`은 모두 "Collected by default via enhanced measurement"로 표기된다. 매개변수는 각각 `form_id, form_name, form_destination`과, 여기에 `form_submit_text`를 더한 것이다. — [Automatically collected events (9234069)](https://support.google.com/analytics/answer/9234069?hl=en)
- [공식] 측정기준 표에서는 `form_destination`을 "Enhanced measurement event / Dimension: text / URL to which form [is] being submitted"로 설명한다. 예시 값은 없다. — [[TABLE] form_destination (13789128)](https://support.google.com/analytics/answer/13789128?hl=en)
- [공식] Google tag 설정 페이지(제목 "Configure your Google tag settings")의 자동 이벤트 감지 항목에는 "Detect form interaction [and] form submission event[s] each time [a] visitor interacts [with a] form on [your] site"라고 적혀 있다. 자동 감지를 끄면 "no products or accounts [that] use this Google tag will receive [the] associated data"가 되므로, 대안으로 "turning off collection [of] events in [the] destination"을 제시한다. — [Configure your Google tag settings (12131703)](https://support.google.com/analytics/answer/12131703?hl=en)
- [공식] support.google.com/analytics/answer/13594742는 조사 시점에 HTTP 404를 반환했다. — [13594742](https://support.google.com/analytics/answer/13594742?hl=en)

### Inferences
- [추론] 공식 정의가 "제출 대상 URL"뿐이므로, 값을 채우는 방식(DOM의 `form.action` 속성을 읽는지, `action` 속성 원문을 읽는지)은 문서로 확정할 수 없다. 실제 값은 DebugView나 네트워크 요청(`ep.form_destination`)을 직접 관찰해 확인해야 한다.

### Gaps
- developers.google.com GA4 이벤트 레퍼런스에 `form_destination`의 별도 정의가 있는지는 확인하지 못했다. 열람하지 않았다.
- 9234069 변환 결과에 "Every event parameter value must be 100 characters or fewer"라는 문구가 있었다. 이것이 `form_destination`에도 적용되는지(URL이 잘리는지)는 확인하지 못했다.

## Q2. 데이터 수정(Data redaction)이 `form_destination`에 적용되는가

### Takeaway
적용된다. 다만 범위가 제한적이다. 공식 문서는 쿼리 매개변수 수정 대상에 `form_destination`을 명시한다. 그러나 수정되는 것은 관리자가 목록에 넣은 쿼리 매개변수 키의 값과 이메일 패턴뿐이다. 쿼리 문자열 전체나 URL fragment(`#...`)를 지운다는 언급은 없다.

### Cited Findings
- [공식] 적용 범위 원문: "Data redaction uses text patterns to identify likely email addresses across all event parameters and the URL query parameters that are included as part of the event parameters page_location, page_referrer, page_path, link_url, video_url, and form_destination." — [Data redaction (13544947)](https://support.google.com/analytics/answer/13544947?hl=en)
- [공식] 동작 방식은 이벤트를 수집하기 전에 검사해 "remove any text it understands as an email address or query parameter key-value pair"이다. 쿼리 매개변수는 "enter a list of the query parameters you want to redact (e.g., firstname, lastname, email_address)"로 관리자가 직접 지정한다. 예시 결과는 `https://www.example.com/?firstname=(redacted)&lastname=(redacted)&email_address=(redacted)`로, 키는 남고 값만 바뀐다. — [13544947](https://support.google.com/analytics/answer/13544947?hl=en)
- [공식] 수정은 "occurs client side after Analytics modifies or creates events"이며 "before data is sent to Analytics"에 이루어진다. "currently available only for web data streams"이다. 이메일 수정은 "on a best-effort basis"이다. — [13544947](https://support.google.com/analytics/answer/13544947?hl=en)
- [공식] 기본값 관련 원문: "When you create a new property, email data redaction is on by default." 쿼리 매개변수 수정은 목록을 입력해야 동작한다. — [13544947](https://support.google.com/analytics/answer/13544947?hl=en)
- [공식] 제한 사항 원문: "does not evaluate HTTP-header values", "won't prevent the collection of PII via Measurement Protocol or Data Import", "the ultimate responsibility for meeting regulatory requirements still lies with the entity collecting data". — [13544947](https://support.google.com/analytics/answer/13544947?hl=en)
- [공식] 페이지 본문에 "fragment"나 "hash"라는 단어는 없다. "#"는 링크 앵커에만 나온다(WebFetch로 본문을 확인한 결과). — [13544947](https://support.google.com/analytics/answer/13544947?hl=en)
- [실무자/2차] 제3자 글은 Google 내부 이메일 정규식이 `[A-Z0-9.*%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}`이라고 주장한다. Google 공식 문서로 확인되지 않은 내용이다. — [Data Journal](https://datajournal.datakyu.co/google-analytics-4-data-redaction-guide/) (검색 요약으로만 확인했고 페이지는 열람하지 않음)

### Inferences
- [추론] URL fragment에 토큰이 있으면(예: `#token=...`) 쿼리 매개변수 수정의 대상이 아니라고 보는 것이 타당하다. 문서가 "query parameter key-value pair"만 다루기 때문이다. 이메일 형태가 아닌 임의 토큰은 이메일 수정에도 걸리지 않는다. 따라서 fragment 속 토큰이 `form_destination`에 포함되어 전송될 경우 data redaction으로는 막을 수 없을 가능성이 높다. 실측으로 확인하지는 않았다.
- [추론] 수정이 클라이언트 측(gtag.js)에서 이루어지므로, 실제로 적용됐는지는 브라우저 네트워크 요청의 `ep.form_destination` 값을 보면 검증할 수 있다.

### Gaps
- fragment가 수정 대상에서 제외되는지에 대한 Google의 명시적 진술은 찾지 못했다. 위 내용은 문서에 언급이 없다는 데서 나온 추론이다.

## Q3. `action` 속성이 없는 양식에서 `form_destination` 값

### Takeaway
공식 문서나 실무자 글 중 "action이 없으면 현재 페이지 URL이 들어간다"고 명시하고 쿼리나 해시가 포함된 실제 예시를 보여 준 출처는 찾지 못했다. HTML 표준상 `form.action` getter는 action이 없거나 빈 값이면 문서 URL을 반환한다. 그러므로 GA4가 이 속성을 읽는다면 현재 페이지의 전체 URL이 들어갈 것으로 추정된다.

### Cited Findings
- [표준] `action` IDL getter 원문: "If attribute is null or attribute's value is the empty string, then return this's node document's URL." — [WHATWG HTML, form-control-infrastructure](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html)
- [표준] 제출 알고리즘의 13단계는 "If action is the empty string, let action be the URL of the form document."이다. GET 제출에서는 "Set parsed action's query component to query"로 쿼리가 교체된다. 해당 구간에 fragment에 대한 언급은 없다. — [WHATWG HTML](https://html.spec.whatwg.org/multipage/form-control-infrastructure.html)
- [실무자] MeasureSchool의 테스트 사례(Sofiia Wycisk, 최종 수정 2024-05-09, 테스트 자체는 2022년으로 추정)에서는 Meta Pixel이 만든 숨은 양식 때문에 `form_submit`이 잘못 기록됐다. 이때 "the form_id and form_name parameters are empty, but at the form_destination parameter, we find out that the form_submit is sent to Facebook"이었다. 즉 다른 속성이 비어 있어도 `form_destination`은 채워진다. — [MeasureSchool](https://measureschool.com/form-tracking-in-google-analytics-4/)
- [실무자] Analytics Mania와 MeasureSchool 모두 `form_destination`을 정의 한 줄로만 다루고 구체적인 URL 예시는 들지 않는다. — [Analytics Mania](https://www.analyticsmania.com/post/enhanced-measurement-in-google-analytics-4-the-guide/), [MeasureSchool](https://measureschool.com/form-tracking-in-google-analytics-4/)

### Inferences
- [추론] 표준상 "node document's URL"은 URL 전체를 직렬화한 값이며 query와 fragment를 포함한다(`document.URL`과 같다). 따라서 action이 없는 양식에서 GA4가 `form.action`을 읽는다면 `form_destination`에는 `page_location`과 같은 수준의 전체 URL이 담길 것으로 보인다. 여기에는 `#` 이후 fragment도 포함될 수 있다. `page_location`과 달리 GA4가 fragment를 잘라내는지는 확인되지 않았다. 이 부분은 실측이 필요하다.
- [추론] React나 Next.js에서 `<form onSubmit>`만 쓰는 양식은 대개 action 속성이 없으므로 이 경우에 해당한다.

### Gaps
- GA4 태그(gtag.js)가 `form_destination`을 `form.action`에서 읽는지, `getAttribute('action')`에서 읽는지 확인한 공식 자료나 실무자 분석은 찾지 못했다. Simo Ahava 블로그에서도 관련 글을 찾지 못했다.
- fragment나 쿼리 문자열이 담긴 `form_destination` 실제 관측 예시는 찾지 못했다.

## Q4. form_start/form_submit 감지의 신뢰성, SPA·React 문제, 비활성화 권고

### Takeaway
주요 실무자들은 양식 상호작용 자동 추적을 신뢰할 수 없다고 평가하고, 끄고 직접 이벤트를 보내라고 권고한다. JS로 처리하는 양식(AJAX, `preventDefault`)에서 `form_submit`이 누락되는 문제는 실무자 글과 Next.js 이슈에서 보고됐다. 반대로 실패한 제출이나 숨은 양식 때문에 잘못 집계되는 문제도 보고됐다.

### Cited Findings
- [실무자] Julius Fedorovicius(Analytics Mania, 2025-11-28 갱신)는 "Unfortunately, in many cases, it will not be reliable.", "It won't be able to track AJAX forms", "It might track an event when the form was submitted unsuccessfully"라고 썼다. 권고는 "I would not recommend using form tracking of enhanced measurement."이고, 표에서는 "Disable (unreliable, use GTM)"로 정리했다. 본인은 "I never use that because of its unreliability."라고 밝혔다. — [Analytics Mania](https://www.analyticsmania.com/post/enhanced-measurement-in-google-analytics-4-the-guide/)
- [실무자] MeasureSchool(2024-05-09)의 관찰은 "GA4 can unfortunately falsely record a form_submit event when Meta Pixels are implemented"와 "for the 22 visitors, they triggered 42 form_submit events"이다. 유효하지 않은 제출도 집계됐다. 권고는 GTM 방식으로 추적하되 "we should first disable the form interactions enhanced measurement option"이다. 설정을 조정할 수 있는 항목이 "no settings we can access to modify them"이라고도 썼다. — [MeasureSchool](https://measureschool.com/form-tracking-in-google-analytics-4/)
- [실무자] Nick van Maaren(Measurebase, 2026-10-17)은 "Form interactions · off until you have checked it"라고 제목을 달았다. 이유로 "many modern form tools submit through JavaScript in a way GA4 either misses or double counts"를 들었다. 권고는 "Turn it off and track the forms that matter explicitly"이고, 켜 둘 경우에는 "treat `form_submit` as a diagnostic, never as a conversion"이다. PII나 `form_destination`은 다루지 않는다. — [Measurebase](https://measurebase.com/resources/ga4-enhanced-measurement)
- [이슈] vercel/next.js #100938 "GA4 form_submit event not sent"(2026-10-30, 일반 사용자가 등록, Next 16.5.0-canary.32, React 19.3.1)은 Form interactions를 켠 상태에서 "only `form_start` actually sent"를 보고했다. 메인테이너 답변과 연결된 PR은 없다("No branches or pull requests"). `form_destination` 값은 언급되지 않았다. 검색 요약에 있던 "Oct 30, 2026 커밋이 수정 예정"이라는 내용은 이슈 페이지에서 확인되지 않았다. — [GitHub issue #100938](https://github.com/vercel/next.js/issues/100938)
- [2차/검색 요약] 여러 블로그(MonsterInsights, climbpast 등)가 `preventDefault`나 fetch로 처리하는 양식에서는 자동 `form_submit`이 발생하지 않는다고 설명한다. 이 내용은 검색 결과 요약으로만 확인했고 원문은 열람하지 않았다. — [MonsterInsights](https://www.monsterinsights.com/ga4-enhanced-measurement-guide-alternatives/), [climbpast](https://climbpast.com/blog/ga4-form-submission-tracking-not-working)
- [공식] Google 문서에는 SPA, React, AJAX 양식의 동작이나 신뢰성에 관한 언급이 없다. 9216061과 9234069를 확인했다. — [9216061](https://support.google.com/analytics/answer/9216061?hl=en), [9234069](https://support.google.com/analytics/answer/9234069?hl=en)

### Inferences
- [추론] Next.js #100938에서 `form_start`는 전송되고 `form_submit`만 누락됐다. 따라서 SPA 양식에서는 첫 상호작용 시점에 `form_start`가 `form_destination`과 함께 전송될 수 있다. 제출 이벤트가 누락되더라도 URL 노출 경로는 남는다는 뜻이다. 이는 이슈 내용과 공식 매개변수 정의(form_start에도 `form_destination` 포함)를 결합한 추론이다.
- [추론] 신뢰성과 개인정보라는 두 측면 모두에서 실무자들의 공통 권고는 "Form interactions 끄기 + 성공 시점에 직접 이벤트 전송"이다.

### Gaps
- Simo Ahava, Loves Data, Optimize Smart의 해당 주제 글은 찾지 못했거나 열람하지 못했다. Loves Data 글(https://www.lovesdata.com/blog/enhanced-measurement/)은 검색 결과에만 나왔다.
- Google 직원이나 Product Expert가 `form_destination`에 대해 답한 Community 스레드는 찾지 못했다.
- PII나 URL 유출 관점에서 `form_destination`을 직접 경고한 실무자 글은 찾지 못했다. 데이터 수정 공식 문서가 대상 필드로 열거한 것이 유일한 직접 언급이다.
