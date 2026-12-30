import { useId, type ComponentProps, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

interface FrameProps {
  label: string;
  hint?: string;
  errors?: string[];
}

interface ControlProps {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
}

/** 見出し、入力欄、エラーを1組にする。読み上げでもエラーが入力欄と結び付く。 */
function Frame({
  label,
  hint,
  errors,
  required,
  children,
}: FrameProps & { required?: boolean; children: (control: ControlProps) => ReactNode }) {
  const id = useId();
  const note = errors?.[0] ?? hint;

  return (
    <div className="grid content-start gap-1">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-[11px] font-normal text-destructive">必須</span>}
      </Label>
      {children({
        id,
        "aria-invalid": errors !== undefined,
        "aria-describedby": note ? `${id}-note` : undefined,
      })}
      {note && (
        <p id={`${id}-note`} className={errors ? "text-destructive" : "text-muted-foreground"}>
          {note}
        </p>
      )}
    </div>
  );
}

export function Field({ label, hint, errors, ...props }: FrameProps & ComponentProps<typeof Input>) {
  return (
    <Frame label={label} hint={hint} errors={errors} required={props.required}>
      {(control) => <Input {...control} {...props} />}
    </Frame>
  );
}

/** 数値の欄。type="number" は、読めない入力を空文字にしてしまうため使わない。 */
export function NumberField(props: ComponentProps<typeof Field>) {
  return <Field inputMode="numeric" autoComplete="off" {...props} />;
}

export function TextareaField({
  label,
  hint,
  errors,
  ...props
}: FrameProps & ComponentProps<typeof Textarea>) {
  return (
    <Frame label={label} hint={hint} errors={errors}>
      {(control) => <Textarea {...control} {...props} />}
    </Frame>
  );
}

interface SelectFieldProps extends FrameProps {
  name: string;
  defaultValue?: string;
  options: Record<string, string>;
  /** 選ばなくてもよい項目で、空の選択肢に出す言葉 */
  emptyLabel?: string;
}

export function SelectField({ label, hint, errors, options, emptyLabel, ...props }: SelectFieldProps) {
  return (
    <Frame label={label} hint={hint} errors={errors}>
      {(control) => (
        <NativeSelect className="w-full" {...control} {...props}>
          {emptyLabel && <option value="">{emptyLabel}</option>}
          {Object.entries(options).map(([value, text]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </NativeSelect>
      )}
    </Frame>
  );
}
