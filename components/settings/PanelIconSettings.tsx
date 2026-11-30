import { useEffect, useState } from "react";
import { ApiError, fetchPanelIconOptions, updatePanelIcon } from "../../lib/api";
import { useI18n } from "../../lib/i18n";
import type { PanelIcon, PanelIconInput } from "../../lib/types";
import { AnimatedDetails } from "../ui/AnimatedDetails";
import { Button } from "../ui/Button";
import { Collapse } from "../ui/Collapse";
import { Icon } from "../ui/Icon";
import { MaterialSelect } from "../ui/MaterialSelect";

const MAX_BYTES = 45 * 1024;

async function fileData(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return btoa(String.fromCharCode(...bytes));
}

export function PanelIconSettings({ selected, onSaved, onToast }: {
  selected: PanelIcon;
  onSaved?: (icon: PanelIcon) => void;
  onToast: (message: string) => void;
}) {
  const { t } = useI18n();
  const [source, setSource] = useState(selected.type);
  const [serverFile, setServerFile] = useState("");
  const [upload, setUpload] = useState<File>();
  const [savedUploadName, setSavedUploadName] = useState("");
  const [options, setOptions] = useState<Awaited<ReturnType<typeof fetchPanelIconOptions>>>();
  const [optionsFailed, setOptionsFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const choices = [
    { value: "none", label: t("无图标", "No icon") },
    { value: "server", label: t("服务器图片", "Server image") },
    { value: "upload", label: t("自定义上传", "Custom upload") },
  ];

  useEffect(() => {
    if (source !== "server" && selected.type !== "upload") return;
    const request = new AbortController();
    void fetchPanelIconOptions(request.signal).then((result) => {
      if (request.signal.aborted) return;
      setOptions(result);
      setSavedUploadName(result.uploadedFileName ?? "");
      setOptionsFailed(false);
      setServerFile((current) => {
        const filename = current || result.selectedFile;
        return result.files.includes(filename) ? filename : "";
      });
    }).catch(() => {
      if (!request.signal.aborted) setOptionsFailed(true);
    });
    return () => request.abort();
  }, [attempt, selected.revision, selected.type, source]);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      let input: PanelIconInput = { type: "none" };
      if (source === "server") input = { type: "server", file: serverFile };
      if (source === "upload" && upload) input = { type: "upload", data: await fileData(upload), fileName: upload.name };
      const response = await updatePanelIcon(input);
      if (response.type === "upload" && upload) setSavedUploadName(upload.name);
      else setSavedUploadName("");
      setUpload(undefined);
      setAttempt((value) => value + 1);
      onSaved?.(response);
      onToast(t("面板图标已保存", "Panel icon saved"));
    } catch (caught) {
      const code = caught instanceof ApiError ? caught.code : "";
      const messages: Record<string, string> = {
        panel_icon_dimensions: t("请选择边长 32–512 像素的正方形图片。", "Choose a square image from 32 to 512 pixels per side."),
        panel_icon_too_large: t("图片大小不能超过 45 KiB。", "The image must be 45 KiB or smaller."),
        invalid_panel_icon: t("无法读取图片，请选择有效的静态 PNG。", "The image could not be read. Choose a valid static PNG."),
        panel_icon_unavailable: t("服务器图片已不可用，请重新读取并选择。", "The server image is unavailable. Reload the list and choose again."),
      };
      setError(Object.hasOwn(messages, code) ? messages[code] : t("无法确认图标是否保存，请刷新页面核对后重试。", "The save could not be confirmed. Refresh to check the current icon, then try again."));
    } finally {
      setSaving(false);
    }
  };

  const canSave = !saving && (
    (source === "none" && selected.type !== "none") ||
    (source === "server" && !optionsFailed && Boolean(options?.files.includes(serverFile))) ||
    (source === "upload" && upload !== undefined)
  );
  return <AnimatedDetails className="settings-disclosure general-setting-item">
    <summary><span><Icon name="image" /><span><strong>{t("面板图标", "Panel icon")}</strong><small>{choices.find((choice) => choice.value === selected.type)?.label}</small></span></span><Icon name="expand_more" /></summary>
    <div className="background-settings panel-icon-settings">
      <div className="field">
        <span>{t("来源", "Source")}</span>
        <MaterialSelect ariaLabel={t("面板图标来源", "Panel icon source")} value={source} options={choices} disabled={saving} onChange={(value) => {
          setSource(value as PanelIcon["type"]);
          setError("");
        }} />
        <small className="field-hint">{t("图标会显示在浏览器标签页、面板和登录页。无图标时，标签页留空，面板和登录页使用默认标志。", "The icon appears in the browser tab, panel and sign-in page. No icon leaves the tab blank and uses the default mark in the panel and on sign-in.")}</small>
        <small className="field-hint">{t("使用静态方形 PNG，边长 32–512 像素，最大 45 KiB。建议使用 128–256 像素的透明 PNG。", "Use a static, square PNG from 32 to 512 pixels per side and up to 45 KiB. A transparent 128–256 px PNG works well.")}</small>
      </div>
      <Collapse expanded={source === "server"}>
        <div className="field">
          <span>{t("服务器图片", "Server image")}</span>
          <MaterialSelect ariaLabel={t("服务器图标图片", "Server icon image")} value={serverFile} onChange={(value) => { setServerFile(value); setError(""); }}
            disabled={saving || optionsFailed || !options?.files.length} searchable={(options?.files.length ?? 0) > 8}
            placeholder={options?.files.length ? t("请选择", "Select") : options ? t("目录中没有符合要求的图片", "No eligible images in the directory") : optionsFailed ? t("读取失败", "Unable to load") : t("读取中…", "Loading…")}
            options={(options?.files ?? []).map((file) => ({ value: file, label: file }))} />
          {options ? <small className="field-hint panel-icon-directory">{t("图片目录", "Image directory")} <code>{options.directory}</code></small> : null}
          {optionsFailed ? <small className="field-hint" role="alert">{t("无法读取服务器图片列表。", "Could not read the server image list.")}</small> : null}
          <Button compact variant="text" icon="refresh" disabled={saving} onClick={() => { setOptions(undefined); setOptionsFailed(false); setAttempt((value) => value + 1); }}>{t("重新读取图片列表", "Reload image list")}</Button>
        </div>
      </Collapse>
      <Collapse expanded={source === "upload"}>
        <div className="panel-icon-upload">
          <label className="md-button md-button--tonal panel-icon-upload__picker">
            {t("选择 PNG 文件", "Choose a PNG file")}
            <input type="file" accept=".png,image/png" disabled={saving} onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setUpload(undefined);
              setError("");
              if (file.size > MAX_BYTES || !file.size || !/\.png$/i.test(file.name)) {
                setError(t("请选择不超过 45 KiB 的静态 PNG 文件。", "Choose a static PNG file of 45 KiB or less."));
                return;
              }
              setUpload(file);
            }} />
          </label>
          {upload ? <span className="panel-icon-upload__name">{t("待保存", "Ready to save")} · <strong>{upload.name}</strong></span>
            : selected.type === "upload" ? <span className="panel-icon-upload__name">{t("正在使用", "In use")} · <strong>{savedUploadName || t("已保存的 PNG", "Saved PNG")}</strong></span> : null}
        </div>
      </Collapse>
      {error ? <div className="dialog-error" role="alert"><Icon name="error" size={19} /><span>{error}</span></div> : null}
      <Button variant="tonal" disabled={!canSave} onClick={() => void save()}>{saving ? t("保存中…", "Saving…") : t("保存面板图标", "Save panel icon")}</Button>
    </div>
  </AnimatedDetails>;
}
