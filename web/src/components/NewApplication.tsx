"use client";

import { useRouter } from "next/navigation";
import { Fragment, useRef, useState } from "react";
import { ApplicationForm, type ApplicationFormHandle } from "./ApplicationForm";
import { JobPostingImport } from "./JobPostingImport";

export function NewApplication() {
  const router = useRouter();
  const form = useRef<ApplicationFormHandle>(null);
  // 画面は隠れたまま残るので、登録したら空の入力欄に作り直す。残すと、戻ったときに二重に登録できる。
  const [savedCount, setSavedCount] = useState(0);

  return (
    <>
      <h1 className="mb-3 text-lg font-bold">応募先の追加</h1>
      <Fragment key={savedCount}>
        <JobPostingImport onRead={(values) => form.current!.fill(values)} />
        <ApplicationForm
          ref={form}
          onSaved={() => {
            setSavedCount(savedCount + 1);
            router.push("/applications");
          }}
        />
      </Fragment>
    </>
  );
}
