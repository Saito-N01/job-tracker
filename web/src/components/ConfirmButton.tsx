"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  children: string;
  /** 同じ文字のボタンが並ぶとき、読み上げで区別できる名前 */
  label?: string;
  message: string;
  /** 確認の後に押すボタンの文字 */
  confirmLabel?: string;
  pending: boolean;
  onConfirm: () => void;
}

/** 削除など、元に戻せない操作のボタン。押したら確認を出してから行う。 */
export function ConfirmButton({
  children,
  label,
  message,
  confirmLabel = "削除する",
  pending,
  onConfirm,
}: Props) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <Button variant="destructive" aria-label={label} disabled={pending} onClick={() => setAsking(true)}>
        {children}
      </Button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <p>{message}</p>
      <Button variant="destructive" disabled={pending} onClick={onConfirm}>
        {confirmLabel}
      </Button>
      {/* 続けて Enter を押しても実行しないよう、「やめる」を選んでおく。 */}
      <Button variant="outline" autoFocus disabled={pending} onClick={() => setAsking(false)}>
        やめる
      </Button>
    </div>
  );
}
