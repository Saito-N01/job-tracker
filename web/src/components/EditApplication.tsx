"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import type { Application } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { ApplicationForm } from "./ApplicationForm";
import { ErrorMessage } from "./ErrorMessage";

export function EditApplication() {
  // リンクから開くたびに読み直す。隠れて残っていた古い内容から編集を始めないため。
  const { bfcacheId, push } = useRouter();
  const { id } = useParams<{ id: string }>();
  // 「戻る」では残った画面に戻るため、保存したときも作り直す。残すと、保存前の内容と比べて変更を見落とす。
  const [savedCount, setSavedCount] = useState(0);

  return (
    <>
      <h1 className="mb-3 text-lg font-bold">応募先の編集</h1>
      <Loaded
        key={`${bfcacheId}-${savedCount}`}
        id={id}
        onSaved={() => {
          setSavedCount(savedCount + 1);
          push(`/applications/${id}`);
        }}
      />
    </>
  );
}

function Loaded({ id, onSaved }: { id: string; onSaved: () => void }) {
  const { data, error, reload } = useApi<{ data: Application }>(`/applications/${id}`);

  if (!data) {
    return error ? (
      <ErrorMessage error={error} onRetry={reload} />
    ) : (
      <p role="status">読み込んでいます…</p>
    );
  }

  return <ApplicationForm initial={data.data} onSaved={onSaved} />;
}
