import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nProvider } from "../lib/i18n";
import { AccountsPage } from "../components/pages/AccountsPage";
import { AuditPage } from "../components/pages/AuditPage";
import { RecordPager } from "../components/ui/RecordHistory";
import { SettingsDialog } from "../components/settings/SettingsDialog";
import { emptyDashboard } from "../lib/empty-dashboard";
import { subscriptionLinks } from "../lib/subscription-links";
import { navigation } from "../lib/navigation";
import * as api from "../lib/api";
import type { Account } from "../lib/types";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear(); });
const english = (node: React.ReactNode) => { localStorage.setItem("castorice-language", "en"); return render(<I18nProvider>{node}</I18nProvider>); };
const account = (id: number): Account => ({ id: `qa-${id}`, name: `QA ${id}`, email: "", status: "registered", configuredStatus: "active", expiryStatus: "notConfigured", coreEvidence: "unknown", protocols: ["AnyTLS"], usedBytes: 0, usageSource: "unmapped", quotaBytes: 0, expiresAt: "", onlineDevices: 0 });

it.each([0, 1, 49, 50, 51])("uses a single counter and pager for %i records of every kind", (total) => {
  for (const kind of ["accounts", "alerts", "audit"] as const) {
    english(<RecordPager label={kind} total={total} page={1} totalPages={Math.max(1, Math.ceil(total / 50))} onPageChange={vi.fn()} />);
    expect(screen.getByText(`${total} total records`)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Previous page" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Next page" })).toHaveProperty("disabled", total <= 50);
    cleanup();
  }
});

it.each([
  { page: 2, totalPages: 3, slots: ["1", "2", "3"] },
  { page: 5, totalPages: 5, slots: ["1", "2", "3", "4", "5"] },
  { page: 1, totalPages: 6, slots: ["1", "2", "…", "5", "6"] },
  { page: 1, totalPages: 10, slots: ["1", "2", "…", "9", "10"] },
  { page: 6, totalPages: 10, slots: ["1", "…", "6", "…", "10"] },
  { page: 10, totalPages: 10, slots: ["1", "2", "…", "9", "10"] },
])("shows only the needed page slots at page $page of $totalPages", ({ page, totalPages, slots }) => {
  const { container } = english(<RecordPager label="records" total={totalPages * 50} page={page} totalPages={totalPages} onPageChange={vi.fn()} />);
  const pages = container.querySelector(".record-pager__pages")!;
  expect(Array.from(pages.children, (slot) => slot.textContent)).toEqual(slots);
  expect(pages.querySelector('[aria-current="page"]')?.textContent).toBe(String(page));
});

it("follows scroll direction regardless of whether the pager is expanded", () => {
  let notify: (entries: Array<{ isIntersecting: boolean }>) => void = () => {};
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: typeof notify) { notify = callback; }
    observe() {}
    disconnect() {}
  });
  const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const preferences = { matches: false };
  vi.stubGlobal("matchMedia", () => preferences);
  vi.stubGlobal("scrollY", 1000);
  const scroll = (top: number) => {
    vi.stubGlobal("scrollY", top);
    fireEvent.scroll(window);
  };
  const dock = (isIntersecting: boolean) => act(() => notify([{ isIntersecting }]));
  const backToTop = () => screen.queryByRole("button", { name: "Back to top" });
  english(<section className="record-page"><h1>Records</h1><RecordPager label="records" total={155} page={2} totalPages={4} onPageChange={vi.fn()} /></section>);
  dock(false);
  expect(backToTop()).toBeNull();
  scroll(999);
  expect(backToTop()).toBeTruthy();
  dock(true);
  expect(backToTop()).toBeTruthy();
  scroll(1000);
  expect(backToTop()).toBeNull();
  scroll(999);
  expect(backToTop()).toBeTruthy();
  const count = screen.getByText("Page 2 of 4").parentElement;
  expect(count?.getAttribute("aria-hidden")).toBe("true");
  fireEvent.click(backToTop()!);
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "smooth" });
  expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Records" }));
  preferences.matches = true;
  fireEvent.click(backToTop()!);
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "instant" });
  scroll(1000);
  expect(backToTop()).toBeNull();
  expect(count?.getAttribute("aria-hidden")).toBe("false");
  scroll(999);
  expect(backToTop()).toBeTruthy();
  dock(false);
  expect(backToTop()).toBeTruthy();
  scroll(0);
  expect(backToTop()).toBeNull();
});

it("allows returning to the top when a single page of records can scroll", () => {
  vi.stubGlobal("scrollY", 800);
  english(<RecordPager label="records" total={45} page={1} totalPages={1} onPageChange={vi.fn()} />);
  vi.stubGlobal("scrollY", 799);
  fireEvent.scroll(window);
  expect(screen.getByRole("button", { name: "Back to top" })).toBeTruthy();
  vi.stubGlobal("scrollY", 800);
  fireEvent.scroll(window);
  expect(screen.queryByRole("button", { name: "Back to top" })).toBeNull();
});

it("paginates accounts and resets after filtering", async () => {
  english(<AccountsPage accounts={Array.from({ length: 121 }, (_, index) => account(index))} unattributedBytes={12.5e9} onConfigure={vi.fn()} />);
  const pinned = document.querySelector(".accounts-table tbody tr:first-child")!;
  expect(pinned.textContent).toContain("Unattributed12.5 GB");
  expect(pinned.querySelector("button, a, [tabindex]")).toBeNull();
  expect(document.querySelectorAll(".accounts-table tbody tr")).toHaveLength(51);
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect(screen.getByText("QA 50")).toBeTruthy();
  expect(document.querySelector(".accounts-table tbody tr:first-child")).toBe(pinned);
  fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
  expect(screen.getByText("QA 0")).toBeTruthy();
  expect(document.querySelectorAll(".accounts-table tbody tr")).toHaveLength(51);
  fireEvent.click(screen.getByRole("button", { name: "Search and sort accounts" }));
  fireEvent.change(await screen.findByRole("textbox", { name: "Search accounts" }), { target: { value: "　ＱＡ １２０ " } });
  expect(screen.getByText("1 total records")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Next page" })).toHaveProperty("disabled", true);
  expect(document.querySelector(".accounts-table tbody tr:first-child")).toBe(pinned);
});

it("returns to page one after a filter round trip", async () => {
  english(<AccountsPage accounts={Array.from({ length: 121 }, (_, index) => account(index))} onConfigure={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect(screen.getByText("QA 50")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Search and sort accounts" }));
  const search = await screen.findByRole("textbox", { name: "Search accounts" });
  fireEvent.change(search, { target: { value: "QA 120" } });
  expect(screen.getByText("1 total records")).toBeTruthy();
  fireEvent.change(search, { target: { value: "" } });
  expect(screen.getByText("Page 1 of 3")).toBeTruthy();
  expect(screen.getByText("QA 0")).toBeTruthy();
  expect(document.querySelectorAll(".accounts-table tbody tr")).toHaveLength(51);
});

it("retains a clamped account page when polling removes and later restores records", () => {
  const accounts = Array.from({ length: 121 }, (_, index) => account(index));
  const { rerender } = english(<AccountsPage accounts={accounts} onConfigure={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect(screen.getByText("QA 100")).toBeTruthy();
  rerender(<I18nProvider><AccountsPage accounts={accounts.slice(0, 60)} onConfigure={vi.fn()} /></I18nProvider>);
  expect(screen.getByText("Page 2 of 2")).toBeTruthy();
  rerender(<I18nProvider><AccountsPage accounts={accounts} onConfigure={vi.fn()} /></I18nProvider>);
  expect(screen.getByText("Page 2 of 3")).toBeTruthy();
  expect(screen.getByText("QA 50")).toBeTruthy();
});

it("fetches only the selected account subscription and aborts a late response on close", async () => {
  let complete: (value: { url: string }) => void = () => undefined;
  const fetch = vi.spyOn(api, "fetchSubscriptionUrl").mockImplementation(() => new Promise((resolve) => { complete = resolve; }));
  english(<AccountsPage accounts={[account(1), account(2)]} subscriptions={[{ id: "first", account: "qa-1", protocols: ["AnyTLS"], enabled: true }, { id: "second", account: "QA 2", protocols: ["AnyTLS"], enabled: true }]} onConfigure={vi.fn()} />);
  expect(fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "View QA 1 subscriptions" }));
  expect(screen.getByText("Loading subscription")).toBeTruthy();
  expect((screen.getByRole("button", { name: "Copy URL" }) as HTMLButtonElement).disabled).toBe(true);
  await waitFor(() => expect(fetch).toHaveBeenCalledWith("first", expect.any(AbortSignal)));
  const signal = fetch.mock.calls[0][1];
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  await waitFor(() => expect(signal?.aborted).toBe(true));
  expect(document.querySelector(".md-dialog-layer.is-closing")).toBeTruthy();
  await waitFor(() => expect(document.querySelector(".account-subscriptions")).toBeNull());
  complete({ url: "https://publisher.example.com/one.yaml" });
  fireEvent.click(screen.getByRole("button", { name: "View QA 2 subscriptions" }));
  await waitFor(() => expect(fetch).toHaveBeenLastCalledWith("second", expect.any(AbortSignal)));
  expect(screen.queryByTitle("Subscription QR code")).toBeNull();
  complete({ url: "https://publisher.example.com/two.yaml" });
  expect(await screen.findByTitle("Subscription QR code")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Copy Clash link" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Copy Shadowrocket link" })).toBeTruthy();
});

it("does not fetch disabled or unrelated subscriptions and supports retry", async () => {
  const fetch = vi.spyOn(api, "fetchSubscriptionUrl").mockRejectedValueOnce(new Error("Synthetic")).mockResolvedValue({ url: "https://publisher.example.com/a.yaml" });
  const { rerender } = english(<AccountsPage accounts={[account(1)]} subscriptions={[{ id: "disabled", account: "qa-1", protocols: [], enabled: false }]} onConfigure={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "View QA 1 subscriptions" }));
  expect(await screen.findByText("This account or subscription record is disabled")).toBeTruthy();
  expect(fetch).not.toHaveBeenCalled();
  rerender(<I18nProvider><AccountsPage accounts={[account(1)]} subscriptions={[{ id: "enabled", account: "qa-1", protocols: [], enabled: true }]} onConfigure={vi.fn()} /></I18nProvider>);
  await screen.findByRole("alert");
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByTitle("Subscription QR code");
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("encodes the original URL and Unicode name without changing query credentials", () => {
  const url = "https://publisher.example.com/订阅.yaml?token=synthetic%2Bvalue&a=2";
  const links = subscriptionLinks(url, "示例 QA & test");
  const clash = new URL(links.clash);
  expect(clash.searchParams.get("url")).toBe(url);
  expect(clash.searchParams.get("name")).toBe("示例 QA & test");
  const encoded = links.shadowrocket.split("sub://")[1].split("?")[0];
  expect(new TextDecoder().decode(Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0)))).toBe(url);
  expect(() => subscriptionLinks("javascript:alert(1)", "QA")).toThrow();
  expect(() => subscriptionLinks("https://user:secret@example.com/a", "QA")).toThrow();
});

it("refreshes audit records immediately after a retention setting change", async () => {
  const event = { id: "old", action: "Aged audit", category: "系统" as const, actor: "QA", ip: "192.0.2.1", time: "2026-11-01T00:00:00Z", result: "成功" as const, detail: "Synthetic" };
  const response = { total: 1, page: 1, pageSize: 50, totalPages: 1 };
  const fetch = vi.spyOn(api, "fetchAudits").mockResolvedValueOnce({ ...response, items: [event] }).mockResolvedValueOnce({ ...response, items: [{ ...event, id: "new", action: "Recent audit" }] });
  const { rerender } = english(<AuditPage retentionDays={180} />);
  await screen.findByText("Aged audit");
  rerender(<I18nProvider><AuditPage retentionDays={30} /></I18nProvider>);
  await screen.findByText("Recent audit");
  expect(screen.queryByText("Aged audit")).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("groups timeout, password and all seven retention options under Security", async () => {
  vi.spyOn(api, "fetchBackgroundOptions").mockRejectedValue(new Error("Synthetic"));
  const save = vi.fn().mockResolvedValue(undefined);
  english(<SettingsDialog open onClose={vi.fn()} mode="light" color="violet" onMode={vi.fn()} onColor={vi.fn()} uiSettings={emptyDashboard.uiSettings} onUiSettings={save} nodeName="QA" trafficLimitBytes={0} onEditQuota={vi.fn()} onSaveNodeName={vi.fn()} onToast={vi.fn()} />);
  const group = screen.getByRole("heading", { name: "Security" }).closest("section");
  expect(group?.textContent).toContain("Inactivity timeout");
  expect(group?.textContent).toContain("Change password");
  const summary = Array.from(document.querySelectorAll("summary")).find((element) => element.textContent?.includes("Audit log retention"))!;
  fireEvent.click(summary);
  const retention = summary.closest("details")!;
  expect(retention.querySelector(".field > span")?.textContent).toBe("Retention days");
  expect(retention.querySelector("input, button[type=submit]")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retention days" }));
  expect((await screen.findAllByRole("option")).map((option) => option.querySelector("strong")?.textContent)).toEqual(["30d", "60d", "90d", "120d", "150d", "180d", "365d"]);
  fireEvent.click(screen.getByRole("option", { name: "30d" }));
  await waitFor(() => expect(save).toHaveBeenCalledWith({ auditRetentionDays: 30 }));
  expect(navigation.map((item) => item.id)).toEqual(["overview", "setup", "alerts", "accounts", "services", "network", "traffic", "audit"]);
  expect(navigation.find((item) => item.id === "audit")?.labelEn).toBe("Audit center");
});
