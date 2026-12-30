import { ApplicationDetail } from "@/components/ApplicationDetail";

// 利用者を確かめるまで中身を出さないため、「移った瞬間に表示できるか」の検査は対象外にする。
export const instant = false;

export default function ApplicationDetailPage() {
  return <ApplicationDetail />;
}
