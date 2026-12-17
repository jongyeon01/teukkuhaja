// 분석 동의와 GA4·Clarity(REQ-MEAS-002·003·004). GA4·Clarity는 보조 관찰이고 판정은 서비스 DB 판정 기록으로 한다(ADR-004).
// 동의하기 전에는 스크립트를 불러오지 않는다. 닉네임·메시지·방 코드·재입장 토큰은 보내지 않는다.

const GA_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "";
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID ?? "";
const KEY = "tk:consent";

export type Consent = "granted" | "denied" | null;

type W = Window & {
  dataLayer?: unknown[];
  gtag?: (...a: unknown[]) => void;
  clarity?: ((...a: unknown[]) => void) & { q?: unknown[] };
  // 페이지(전체 로드)당 한 번만 불러온 표시
  __tkGa?: boolean;
  __tkClarity?: boolean;
  __tkPop?: boolean;
};
const w = () => window as W;

// 방 코드와 주소 뒤 #(재입장 토큰 #k=)를 지운 주소. GA4에는 이 값만 보낸다(REQ-MEAS-003 ①)
export function scrubUrl(url: string): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    u.hash = "";
    u.pathname = u.pathname.replace(/^\/t\/[^/]+/, "/t/:code");
    return u.toString();
  } catch {
    return "";
  }
}

export function readConsent(): Consent {
  try {
    const v = localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();
export function subscribeConsent(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

export function setConsent(v: "granted" | "denied") {
  localStorage.setItem(KEY, v);
  // 이미 불러온 스크립트는 떼어 낼 수 없어 페이지를 다시 연다(Clarity 녹화를 그 자리에서 멈춘다)
  if (v === "denied" && (w().__tkGa || w().__tkClarity)) return window.location.reload();
  for (const fn of listeners) fn();
  if (v === "granted") loadTools();
}

// 재입장 토큰(#k=)이 주소에 남아 있으면 Clarity가 그 주소를 수집한다. RoomGate가 지울 때까지 기다린다(REQ-MEAS-003)
const hasToken = () => /(^#|&)k=/.test(window.location.hash);

let lastPath = "";
let lastUrl = "";

// GA4는 트리 화면(/t/…)에서 아무것도 보내지 않는다(사용자 결정 2026-12-17). 2026-12-17 실측(실제 측정 ID·당일 gtag.js):
// - 태그가 자동으로 보내는 첫 page_view는 gtag('set')·config의 page_location을 따르지 않고 실제 주소를 보낸다. 앱 없는 정적 HTML로도 같았다.
// - gtag.js가 다 뜨기 전에 앱 안 이동으로 /t/방코드에 들어가면 그 자동 page_view가 방 코드를 싣는다. 스크립트 load 직후 이동해도 실렸다.
// - window['ga-disable-측정ID'] = true를 켜 두면 수집 요청이 0건이었다.
// 그래서 /t/에서는 GA4를 불러오지 않고, 이미 불러왔으면 /t/로 들어가기 "전에" 끈다(roomNavigation). Clarity는 OQ-017로 허용.
const ROOM = /^\/t\//;
const onRoomPath = () => ROOM.test(window.location.pathname);
function setGaDisabled(off: boolean) {
  if (GA_ID) (window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = off;
}
// 앱 안에서 주소를 바꾸기 직전에 부른다(router.push 직전). 이동 뒤 효과에서 끄면 그 사이에 태그가 먼저 보낼 수 있다
export function beforeNavigate(pathname: string) {
  setGaDisabled(ROOM.test(pathname));
}

// 개발 모드 StrictMode에서 두 번 불려도 config가 두 번 나가면 첫 page_view가 2건이 된다
// (Google 태그의 "동일 페이지상 구성의 중복 인스턴스 무시"를 껐기 때문, PRD 02 REQ-MEAS-003 ⑤). 그래서 window 표시로 한 번만
export function loadTools(tries = 0) {
  const win = w();
  if (readConsent() !== "granted") return;
  if (hasToken()) {
    if (tries < 40) setTimeout(() => loadTools(tries + 1), 50);
    return;
  }
  setGaDisabled(onRoomPath());
  if (GA_ID && !win.__tkGa && !onRoomPath()) {
    win.__tkGa = true;
    lastPath = window.location.pathname;
    lastUrl = scrubUrl(window.location.href);
    win.dataLayer = win.dataLayer ?? [];
    // gtag 공식 스니펫과 같다: arguments 객체를 그대로 넣어야 gtag.js가 명령으로 읽는다
    win.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      win.dataLayer!.push(arguments);
    };
    win.gtag("js", new Date());
    // config보다 먼저 set: 그 뒤 이벤트(scroll·화면 전환·우리 이벤트)에 방 코드를 지운 주소가 실린다(①). 첫 자동 page_view는 위 주석
    win.gtag("set", { page_location: lastUrl, page_referrer: scrubUrl(document.referrer) });
    win.gtag("config", GA_ID);
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`);
  }
  // 뒤로·앞으로 가기로 /t/에 들어가는 경우도 주소가 바뀐 그 자리(popstate)에서 끈다
  if (!win.__tkPop) {
    win.__tkPop = true;
    window.addEventListener("popstate", () => setGaDisabled(onRoomPath()));
  }
  // Clarity는 방 코드가 든 주소 수집을 허용했다(OQ-017). 토큰(#k=)만 지운 뒤 불러온다
  if (CLARITY_ID && !win.__tkClarity) {
    win.__tkClarity = true;
    // Clarity 공식 스니펫과 같은 대기열
    const c = ((...a: unknown[]) => void (c.q = c.q ?? []).push(a)) as NonNullable<W["clarity"]>;
    win.clarity = win.clarity ?? c;
    addScript(`https://www.clarity.ms/tag/${encodeURIComponent(CLARITY_ID)}`);
  }
}

function addScript(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

// 앱 안 화면 전환: 주소를 갱신한 뒤 page_view를 직접 보낸다(③). 첫 로드는 태그가 보내므로 경로가 바뀔 때만
export function pageChanged(pathname: string) {
  const win = w();
  // 방 주소에서 처음 열어 GA4를 미뤄 둔 경우: 다른 화면으로 오면 지금 불러온다(그 화면의 첫 page_view는 태그가 보낸다)
  setGaDisabled(ROOM.test(pathname));
  if (!win.__tkGa) return loadTools();
  if (!win.gtag || pathname === lastPath || ROOM.test(pathname)) return;
  const url = scrubUrl(window.location.href);
  win.gtag("set", { page_location: url, page_referrer: lastUrl });
  win.gtag("event", "page_view");
  lastPath = pathname;
  lastUrl = url;
}

// PRD 17 이벤트 중 트리 화면 밖에서 일어나는 것만 보낸다(위 주석: /t/에서는 GA4를 보내지 않음)
export type AnalyticsEvent = ["room_created"];

// 동의 상태일 때만 보낸다. 스크립트가 아직 안 왔어도 dataLayer에 쌓이므로 동의 직후 이벤트도 잃지 않는다
export function track(...[name]: AnalyticsEvent) {
  if (readConsent() !== "granted" || onRoomPath()) return;
  loadTools();
  w().gtag?.("event", name);
}
