import type { Page } from "@playwright/test";

// 트리 화면(SCR-003)이 서버 조회를 마친 상태. 조회 중에는 main에 aria-busy=true가 붙는다
export const treeReady = (page: Page) => page.locator('main[aria-busy="false"] section[aria-label="트리"]');
