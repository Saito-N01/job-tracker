import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/api";

/** 失敗の理由を出す。onRetry を渡すと「再試行」ボタンも出す。 */
export function ErrorMessage({ error, onRetry }: { error?: ApiError; onRetry?: () => void }) {
  if (!error) return null;

  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 text-destructive">
      <p>{error.message}</p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          再試行
        </Button>
      )}
    </div>
  );
}
