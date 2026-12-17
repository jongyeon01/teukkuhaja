import { describe, expect, it } from "vitest";
import { scrubUrl } from "./analytics";

describe("scrubUrl (REQ-MEAS-003)", () => {
  it("방 코드와 # 뒤(재입장 토큰)를 지운다", () => {
    expect(scrubUrl("https://a.dev/t/Hn4cQ2xW9pLr#k=abc")).toBe("https://a.dev/t/:code");
    expect(scrubUrl("https://a.dev/t/Hn4cQ2xW9pLr/x?y=1")).toBe("https://a.dev/t/:code/x?y=1");
    expect(scrubUrl("https://a.dev/new")).toBe("https://a.dev/new");
    expect(scrubUrl("https://a.dev/privacy#top")).toBe("https://a.dev/privacy");
  });
  it("빈 값·잘못된 주소는 빈 문자열", () => {
    expect(scrubUrl("")).toBe("");
    expect(scrubUrl("not a url")).toBe("");
  });
});
