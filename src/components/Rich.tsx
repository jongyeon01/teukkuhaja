import type { Block, Inline } from "@/lib/privacy";

// 처리방침 마크다운 조각(src/lib/privacy.ts)을 그린다. 서버(/privacy)와 클라이언트(동의 배너) 모두에서 쓴다
export function RichInline({ x }: { x: Inline[] }) {
  return (
    <>
      {x.map((v, i) =>
        typeof v === "string" ? (
          v
        ) : "b" in v ? (
          <strong key={i} className="font-semibold">
            <RichInline x={v.b} />
          </strong>
        ) : (
          <a key={i} href={v.href} target="_blank" rel="noopener noreferrer" className="underline">
            {v.a}
          </a>
        ),
      )}
    </>
  );
}

export function RichBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.t) {
          case "h": {
            const cls = ["", "font-hand text-headline", "mt-6 text-[19px] font-semibold", "mt-2 text-[16px] font-semibold"][b.level];
            const Tag = (["h1", "h1", "h2", "h3"] as const)[b.level];
            return (
              <Tag key={i} className={cls}>
                <RichInline x={b.text} />
              </Tag>
            );
          }
          case "p":
            return (
              <p key={i}>
                <RichInline x={b.text} />
              </p>
            );
          case "table":
            return (
              <div key={i} className="overflow-x-auto">
                <table className="w-full border-collapse text-body-sm">
                  <thead>
                    <tr>
                      {b.head.map((c, j) => (
                        <th key={j} scope="col" className="border border-line bg-surface-sunken px-2.5 py-2 text-left align-top font-semibold">
                          <RichInline x={c} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, k) => (
                          <td key={k} className="border border-line bg-surface px-2.5 py-2 align-top">
                            <RichInline x={c} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          default: {
            const List = b.t;
            return (
              <List key={i} className={`flex flex-col gap-1 pl-5 ${b.t === "ul" ? "list-disc" : "list-decimal"}`}>
                {b.items.map((it, j) => (
                  <li key={j}>
                    <RichInline x={it.text} />
                    {it.sub.length > 0 && (
                      <ul className="mt-1 flex list-[circle] flex-col gap-1 pl-5">
                        {it.sub.map((s, k) => (
                          <li key={k}>
                            <RichInline x={s} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </List>
            );
          }
        }
      })}
    </>
  );
}
