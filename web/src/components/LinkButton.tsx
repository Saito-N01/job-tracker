import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { GuardedLink } from "./GuardedLink";

type Props = ComponentProps<typeof GuardedLink> & VariantProps<typeof buttonVariants>;

/** ボタンの見た目のリンク。cn を通さないと、打ち消し合うクラスが残って枠線が消える。 */
export function LinkButton({ variant, size, className, ...props }: Props) {
  return <GuardedLink className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
