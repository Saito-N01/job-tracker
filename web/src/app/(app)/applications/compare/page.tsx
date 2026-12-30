import { Comparison } from "@/components/Comparison";

// 利用者を確かめるまで中身を出さないため、「移った瞬間に表示できるか」の検査は対象外にする。
export const instant = false;

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string | string[] }>;
}) {
  // 画面側で URL を読むと、隠れている間に別の画面の値になる。ここで受け取って渡す。
  const { ids = "" } = await searchParams;
  return <Comparison ids={String(ids)} />;
}
