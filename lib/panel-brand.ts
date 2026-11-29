import type { PanelIcon } from "./types";

export const DEFAULT_PANEL_TITLE = "CastoriceUI";
export const NO_PANEL_ICON: PanelIcon = { type: "none", revision: "" };
// A valid transparent favicon replaces a previously cached icon on the same tab.
export const BLANK_FAVICON = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII=";

export function panelIconUrl(icon?: PanelIcon) {
  return (icon?.type === "server" || icon?.type === "upload") && /^[0-9a-f]{64}$/.test(icon.revision)
    ? `/api/v2/auth/panel-icon?v=${icon.revision}`
    : "";
}
