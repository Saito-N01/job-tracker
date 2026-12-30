// 利用者を確かめるまで中身を出さないため、「移った瞬間に表示できるか」の検査は対象外にする。
export const instant = false;

export default function HomePage() {
  return (
    <>
      <h1 className="text-lg font-bold">ホーム</h1>
      <p className="mt-3">予定と件数の表示は準備中です。</p>
    </>
  );
}
