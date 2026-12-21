import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "teukkuhaja",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-28",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
    },
    // 운영 500의 오류 메시지를 남기려고 Workers Logs를 켠다(2026-12-22, docs/history.md).
    // 요청마다 남는 호출 기록(invocationLogs)은 끈다. 요청 주소에 방 코드(/t/[code])가 들어가고 접속 정보도 함께 남기 때문이다.
    // 콘솔 출력과 예외만 남는다(vinext는 렌더 오류를 console.error로 찍는다)
    observability: {
      enabled: true,
      logs: { enabled: true, invocationLogs: false },
    },
  }),
});
