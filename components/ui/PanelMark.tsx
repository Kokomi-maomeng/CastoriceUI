import { Icon } from "./Icon";

export function PanelMark({ size, src, onError }: { size: number; src: string; onError?: () => void }) {
  return <span className={`brand-mark${src ? " brand-mark--custom" : ""}`} aria-hidden="true">
    {src ? <img key={src} src={src} alt="" decoding="async" draggable={false} onError={onError} /> : <Icon name="ac_unit" size={size} filled />}
  </span>;
}
