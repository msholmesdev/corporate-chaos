// What has happened, oldest first, kept scrolled to the newest.

import { useEffect, useRef } from "react";
import classes from "./table.module.css";

export function MemoLog({ memos }: { memos: readonly { id: bigint; text: string }[] }) {
  const end = useRef<HTMLDivElement>(null);
  const last = memos[memos.length - 1]?.id;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [last]);
  return (
    <div className={`${classes.panel} ${classes.scroll}`}>
      {memos.map((memo) => (
        <div key={String(memo.id)} className={classes.memo}>
          {memo.text}
        </div>
      ))}
      <div ref={end} />
    </div>
  );
}
