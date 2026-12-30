import { useCallback, useEffect, useState } from "react";

/** 今見えている、書きかけのフォームの数 */
let unsavedForms = 0;
let leaving = false;

/**
 * 書きかけのまま離れる前に確認する。返す関数を、フォームの onChange に渡す。
 * 画面が隠れている間と、フォームが閉じた後は、数えない。
 */
export function useUnsavedWarning(): () => void {
  const [unsaved, setUnsaved] = useState(false);

  useEffect(() => {
    if (!unsaved) return;
    // タブを閉じる、読み込み直すなど。文言はブラウザが決める。
    const warn = (event: BeforeUnloadEvent) => {
      if (!leaving) event.preventDefault();
    };
    unsavedForms++;
    window.addEventListener("beforeunload", warn);
    return () => {
      unsavedForms--;
      window.removeEventListener("beforeunload", warn);
    };
  }, [unsaved]);

  return useCallback(() => setUnsaved(true), []);
}

/** 書きかけがあれば、進んでよいかを聞く。 */
export function confirmLeave(): boolean {
  return (
    unsavedForms === 0 || window.confirm("書きかけの内容があります。保存せずに進みますか？")
  );
}

/** この後の移動では確認しない。ログアウトした後など、必ず移るときに使う。 */
export function leaveWithoutAsking(): void {
  leaving = true;
}
