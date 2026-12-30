import { useId, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props extends ComponentProps<typeof Input> {
  label: string;
  hint?: string;
  errors?: string[];
}

/** 見出し、入力欄、エラーを1組にする。読み上げでもエラーが入力欄と結び付く。 */
export function Field({ label, hint, errors, ...props }: Props) {
  const id = useId();
  const note = errors?.[0] ?? hint;

  return (
    <div className="grid gap-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={errors !== undefined}
        aria-describedby={note ? `${id}-note` : undefined}
        {...props}
      />
      {note && (
        <p id={`${id}-note`} className={errors ? "text-destructive" : "text-muted-foreground"}>
          {note}
        </p>
      )}
    </div>
  );
}
