import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "ページが見つかりません" };

export default function NotFound() {
  return (
    <main className="mx-auto grid max-w-105 gap-2.5 px-5 py-11">
      <h1 className="text-lg font-bold">ページが見つかりません</h1>
      <p>URLが間違っているか、ページがなくなった可能性があります。</p>
      <Link href="/" className="justify-self-start text-primary hover:underline">
        ホームに戻る
      </Link>
    </main>
  );
}
