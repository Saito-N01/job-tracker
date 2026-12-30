import { Menu } from "@base-ui/react/menu";
import { Button } from "@/components/ui/button";
import { allowedMoves, type Move } from "@/lib/status";
import type { Application } from "@/lib/types";

interface Props {
  application: Application;
  disabled: boolean;
  onMove: (move: Move) => void;
}

/**
 * 状態を変えるメニュー。ドラッグできないスマホやキーボードでも使える。
 * select は、閉じたまま矢印キーを押すだけで値が変わる環境があり、意図せず選考が進むため使わない。
 */
export function MoveMenu({ application, disabled, onMove }: Props) {
  return (
    <Menu.Root>
      <Menu.Trigger
        disabled={disabled}
        aria-label={`${application.company_name}の状態を変える`}
        render={<Button variant="outline" size="sm" className="mt-1.5 w-full" />}
      >
        状態を変える
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={2} align="start" className="z-20">
          <Menu.Popup className="border bg-popover py-1 shadow-md outline-none">
            {allowedMoves(application.status).map((move) => (
              <Menu.Item
                key={move.label}
                onClick={() => onMove(move)}
                className="cursor-pointer px-3 py-1.5 outline-none data-highlighted:bg-primary data-highlighted:text-primary-foreground"
              >
                {move.label}
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
