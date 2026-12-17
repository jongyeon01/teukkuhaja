import type { Page } from "@playwright/test";

// GA4 수집 요청(Measurement Protocol v2) 한 건 = 주소의 공통 값 + 본문 줄마다 이벤트 1개(줄이 없으면 주소 자체가 이벤트 1개)
export type Hit = { en: string; dl: string; dr: string; ep: Record<string, string>; raw: string };

export function parseCollect(url: string, body: string): Hit[] {
  const base = new URL(url).searchParams;
  const lines = body.split("\n").filter(Boolean);
  return (lines.length ? lines : [""]).map((line) => {
    const p = new URLSearchParams(base);
    for (const [k, v] of new URLSearchParams(line)) p.set(k, v);
    const ep: Record<string, string> = {};
    for (const [k, v] of p) if (k.startsWith("ep.") || k.startsWith("epn.")) ep[k.replace(/^epn?\./, "")] = v;
    return { en: p.get("en") ?? "", dl: p.get("dl") ?? "", dr: p.get("dr") ?? "", ep, raw: `${url}\n${body}` };
  });
}

// GA4 수집 요청은 가로채 기록하고 204로 끝낸다(Google로 보내지 않음). Clarity 스크립트는 로드 시점 주소만 남기는 가짜로 바꾼다
export async function interceptAnalytics(page: Page) {
  const hits: Hit[] = [];
  const raws: string[] = [];
  const clarity: string[] = [];
  await page.route(/google-analytics\.com\/g\/collect|google\.com\/(g|ccm)\/collect/, async (r) => {
    const req = r.request();
    const body = req.postData() ?? "";
    raws.push(`${req.url()}\n${body}`);
    hits.push(...parseCollect(req.url(), body));
    await r.fulfill({ status: 204 });
  });
  await page.route(/clarity\.ms/, (r) =>
    r.fulfill({ contentType: "text/javascript", body: "(window.__clarityHrefs = window.__clarityHrefs || []).push(location.href);" }),
  );
  page.on("console", () => {});
  return {
    hits,
    raws,
    clarityHrefs: () => page.evaluate(() => (window as unknown as { __clarityHrefs?: string[] }).__clarityHrefs ?? []).catch(() => clarity),
    toolRequests: (urls: string[]) => urls.filter((u) => /googletagmanager|google-analytics|clarity\.ms/.test(u)),
  };
}
