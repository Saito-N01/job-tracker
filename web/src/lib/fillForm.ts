import type { JobPosting } from "./types";

type PostingField = keyof JobPosting;

export interface FillResult {
  /** 値を入れた項目 */
  filled: PostingField[];
  /** 求人に書かれておらず、空欄の項目 */
  missing: PostingField[];
  /** 求人に書かれていたが、本人の入力があるため変えなかった項目 */
  kept: PostingField[];
}

/**
 * 読み取った値を、空の欄と、前回の読み取りで入れたままの欄に入れる。本人が入力した欄は変えない。
 * previous には入れた値を控える。同じフォームでは、同じものを渡し続ける。
 */
export function fillForm(
  form: HTMLFormElement,
  values: JobPosting,
  previous: Map<string, string>,
): FillResult {
  const result: FillResult = { filled: [], missing: [], kept: [] };
  const entries = Object.entries(values) as [PostingField, string | number | null][];

  // 求人ではない文章を貼っただけで、入っている値を消さない。
  if (entries.every(([, value]) => value === null)) return result;

  for (const [name, value] of entries) {
    const input = form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;

    if (input.value !== "" && input.value !== previous.get(name)) {
      previous.delete(name);
      if (value !== null) result.kept.push(name);
      continue;
    }

    // 書かれていない欄も空に戻す。残すと、前の求人の条件が混ざる。
    input.value = value?.toString() ?? "";
    if (value === null) {
      previous.delete(name);
      result.missing.push(name);
    } else {
      previous.set(name, input.value);
      result.filled.push(name);
    }
  }

  return result;
}
