import clsx from "clsx";
import { materialSymbols } from "../../lib/material-symbols";

interface IconProps {
  name: string;
  size?: number;
  filled?: boolean;
  className?: string;
}

export function Icon({ name, size = 22, filled = false, className }: IconProps) {
  const [outline, solid] = Object.hasOwn(materialSymbols, name) ? materialSymbols[name] : materialSymbols.help;
  return (
    <span
      aria-hidden="true"
      className={clsx("material-symbols-rounded", className)}
      data-symbol={name}
      style={{ fontSize: size }}
    >
      <svg viewBox="0 -960 960 960" width="1em" height="1em" fill="currentColor" focusable="false">
        <path d={filled ? solid ?? outline : outline} />
      </svg>
    </span>
  );
}
