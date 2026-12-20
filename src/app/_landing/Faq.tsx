import { FAQ } from "@/lib/faq";

// 펼침은 <details>로 한다. JS 없이 열리고 키보드·스크린리더 동작이 브라우저 기본으로 따라온다
export function Faq() {
  return (
    <section aria-labelledby="faq-title" className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-6 pt-8 pb-10">
      <h2 id="faq-title" className="font-hand text-title">
        자주 묻는 질문
      </h2>
      <div className="flex flex-col rounded-sm bg-surface shadow-panel">
        {FAQ.map((item) => (
          <details key={item.q} className="group border-b border-line-soft last:border-b-0">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 px-5 py-3 text-body-lg font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink [&::-webkit-details-marker]:hidden">
              {item.q}
              <span aria-hidden className="text-ink-soft transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="px-5 pb-4 text-body-md leading-relaxed text-ink-soft">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
