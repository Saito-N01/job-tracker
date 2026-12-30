"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

interface Props {
  children: string;
  /** 同じ文字のボタンが並ぶとき、読み上げで区別できる名前 */
  label?: string;
  message: string;
  pending: boolean;
  onConfirm: () => void;
}

/** 削除のボタン。元に戻せないため、押したら確認を出してから行う。 */
export function ConfirmButton({ children, label, message, pending, onConfirm }: Props) {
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
        削除する
      </Button>
      {/* 続けて Enter を押しても消えないよう、「やめる」を選んでおく。 */}
      <Button variant="outline" autoFocus disabled={pending} onClick={() => setAsking(false)}>
        やめる
      </Button>
    </div>
  );
}
