import Link from "next/link";
import type { ComponentProps } from "react";
import { confirmLeave } from "@/lib/unsaved";

/** 書きかけがあれば、移る前に確認するリンク。書きかけがあり得る画面では、これを使う。 */
export function GuardedLink(props: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      onNavigate={(event) => {
        if (!confirmLeave()) event.preventDefault();
      }}
    />
  );
}
