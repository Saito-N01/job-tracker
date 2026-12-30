import { leaveWithoutAsking } from "./unsaved";

/**
 * ブラウザごと読み込み直して移る。ログイン中の人が変わるときに使う。
 *
 * router.push では、前の人のデータや入力したパスワードがメモリに残る
 * (Next.js は、移る前の画面を隠したまま残すため)。
 */
export function goTo(path: string): void {
  leaveWithoutAsking();
  window.location.assign(path);
}
