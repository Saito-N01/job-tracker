"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApplicationForm } from "./ApplicationForm";

export function NewApplication() {
  const router = useRouter();
  // 画面は隠れたまま残るので、登録したら空の入力欄に作り直す。残すと、戻ったときに二重に登録できる。
  const [savedCount, setSavedCount] = useState(0);

  return (
    <>
      <h1 className="mb-3 text-lg font-bold">応募先の追加</h1>
      <ApplicationForm
        key={savedCount}
        onSaved={() => {
          setSavedCount(savedCount + 1);
          router.push("/applications");
        }}
      />
    </>
  );
}
