import { ApplicationDetail } from "@/components/ApplicationDetail";

// 利用者を確かめるまで中身を出さないため、「移った瞬間に表示できるか」の検査は対象外にする。
export const instant = false;

export default async function ApplicationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  // useParams は今のURLを返すため、隠れた画面では空になり、書きかけが消える。ここで受け取って渡す。
  const { id } = await params;
  return <ApplicationDetail id={id} />;
}
