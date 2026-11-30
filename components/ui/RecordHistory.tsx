import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useI18n } from "../../lib/i18n";
import { Button } from "./Button";
import { Icon } from "./Icon";

export function AnimatedRecords({ children, transitionKey, itemCount, ready = true, liveKey }: { children: ReactNode; transitionKey: string; itemCount: number; ready?: boolean; liveKey?: string }) {
  const container = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const previous = useRef({ height: 0, width: 0, key: transitionKey, count: itemCount, ready: false, liveKey, ids: new Set<string>() });
  useLayoutEffect(() => {
    const element = container.current, inner = content.current;
    if (!element || !inner || typeof ResizeObserver === "undefined") return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const running = () => [element, inner, ...inner.querySelectorAll("[data-live-record]")].flatMap((node) => node.getAnimations?.() ?? []);
    const cancel = () => running().forEach((animation) => animation.cancel());
    const reduce = () => { if (media.matches) cancel(); };
    media.addEventListener?.("change", reduce);
    // Responsive reflow is a new baseline, not a record expansion. Keeping the
    // old desktop height would briefly shrink a mobile list and clamp scroll.
    let frame = 0;
    const observer = new ResizeObserver(() => {
      const rect = inner.getBoundingClientRect();
      if (rect.width !== previous.current.width) {
        const animations = running();
        window.cancelAnimationFrame(frame);
        frame = window.requestAnimationFrame(() => animations.forEach((animation) => animation.cancel()));
      }
      previous.current = { ...previous.current, height: rect.height, width: rect.width };
    });
    observer.observe(inner);
    return () => { observer.disconnect(); window.cancelAnimationFrame(frame); media.removeEventListener?.("change", reduce); cancel(); };
  }, []);
  useLayoutEffect(() => {
    const element = container.current, inner = content.current;
    if (!element || !inner) return;
    const { height, width } = inner.getBoundingClientRect();
    const rows = liveKey === undefined ? [] : Array.from(inner.querySelectorAll<HTMLElement>("[data-live-record]"));
    const before = previous.current;
    previous.current = { height, width, key: transitionKey, count: itemCount, ready, liveKey, ids: new Set(rows.map((row) => row.dataset.liveRecord ?? "")) };
    if (!element.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!before.ready || !ready) return;
    if (before.count === itemCount && before.key === transitionKey && before.liveKey === liveKey) return;
    if (before.width === width && before.height !== height) {
      const running = element.getAnimations();
      const startHeight = running.length ? element.getBoundingClientRect().height : before.height;
      running.forEach((animation) => animation.cancel());
      element.animate([{ height: `${startHeight}px`, overflow: "clip" }, { height: `${height}px`, overflow: "clip" }], { duration: 220, easing: "cubic-bezier(.2,0,0,1)" });
    }
    if (before.key !== transitionKey) {
      inner.getAnimations().forEach((animation) => animation.cancel());
      inner.animate([{ opacity: .35, transform: "translateY(6px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 180, easing: "ease-out" });
    } else {
      for (const row of rows) {
        if (before.ids.has(row.dataset.liveRecord ?? "")) continue;
        row.animate([{ opacity: 0, transform: "translateY(-4px)" }, { opacity: 1, transform: "none" }], { duration: 180, easing: "ease-out" });
      }
    }
  }, [itemCount, liveKey, ready, transitionKey]);
  return <div ref={container} className="record-transition"><div ref={content}>{children}</div></div>;
}

function pageItems(current: number, total: number): Array<number | string> {
  if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);
  if (current <= 2 || current >= total - 1) return [1, 2, "middle", total - 1, total];
  return [1, "before", current, "after", total];
}

export function RecordPager({ total, page, totalPages, onPageChange, label, loading = false, unavailable = false }: {
  total: number; page: number; totalPages: number; onPageChange: (page: number) => void;
  label: string; loading?: boolean; unavailable?: boolean;
}) {
  const { t } = useI18n();
  const anchor = useRef<HTMLDivElement>(null);
  const options = useRef<HTMLDivElement>(null);
  const [nearBottom, setNearBottom] = useState(false);
  const [returning, setReturning] = useState(false);
  const [jump, setJump] = useState("");
  const hasDetails = totalPages > 1;
  const docked = hasDetails && nearBottom;
  const disabled = loading || unavailable;
  useLayoutEffect(() => {
    const controls = options.current;
    const nav = controls?.closest("nav");
    const footer = nav?.parentElement;
    const bar = nav?.querySelector(".record-pager__bar");
    if (!controls || !nav || !footer || !bar) return;

    const syncSize = () => {
      // Reuse the footer width without size containment, which can leave
      // viewport media styles stale on older WebKit during a window resize.
      const availableWidth = footer.clientWidth;
      footer.style.setProperty("--record-pager-available-width", availableWidth + "px");
      footer.toggleAttribute("data-pager-narrow", availableWidth <= 331);
      const { width, height } = controls.getBoundingClientRect();
      const barHeight = bar.getBoundingClientRect().height;
      footer.style.setProperty("--record-pager-details-width", width + "px");
      footer.style.setProperty("--record-pager-details-height", height + "px");
      // Keep the bottom of the page stationary while the card changes height.
      footer.style.setProperty("--record-pager-bar-height", barHeight + "px");
    };
    syncSize();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(syncSize);
    observer?.observe(footer);
    observer?.observe(controls);
    observer?.observe(bar);
    return () => {
      observer?.disconnect();
      footer.style.removeProperty("--record-pager-available-width");
      footer.removeAttribute("data-pager-narrow");
      footer.style.removeProperty("--record-pager-details-width");
      footer.style.removeProperty("--record-pager-details-height");
      footer.style.removeProperty("--record-pager-bar-height");
    };
  }, [hasDetails]);
  useEffect(() => {
    const marker = anchor.current;
    if (!marker || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setNearBottom(entry.isIntersecting), { rootMargin: "0px 0px 30px" });
    observer.observe(marker);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let previousScrollY = Math.max(0, window.scrollY);
    let showingArrow = false;
    const handleScroll = () => {
      const scrollY = Math.max(0, window.scrollY);
      if (scrollY === previousScrollY) return;
      const movingUp = scrollY > 0 && scrollY < previousScrollY;
      previousScrollY = scrollY;
      if (movingUp === showingArrow) return;
      if (movingUp) {
        const viewport = document.scrollingElement;
        // Ignore rubber-band scrolling that only returns to the bottom edge.
        if (viewport && scrollY >= viewport.scrollHeight - viewport.clientHeight - .5) return;
      }
      showingArrow = movingUp;
      setReturning(movingUp);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);
  const scrollToTop = (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail === 0) {
      const heading = anchor.current?.closest(".record-page")?.querySelector("h1");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "instant" : "smooth" });
  };
  const go = (next: number) => {
    if (disabled || !Number.isSafeInteger(next)) return;
    const destination = Math.min(totalPages, Math.max(1, next));
    if (destination === page) return;
    onPageChange(destination);
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
  };
  const scrollToTopLabel = t("回到顶部", "Back to top");
  return <>
    <div ref={anchor} className="record-pager-anchor" aria-hidden="true" />
    <div className="record-pager-footer">
      <nav className="md-pagination" aria-label={label} aria-busy={loading} data-docked={docked}>
        <div className="record-pager__bar">
          <button type="button" onClick={() => go(page - 1)} disabled={disabled || page === 1} aria-label={t("上一页", "Previous page")}><Icon name="chevron_left" size={20} /></button>
          <div className="record-pager__status" data-returning={returning}>
            <div className="record-pager__count" aria-live="polite" aria-hidden={returning}>
              <strong>{t(`第 ${page} / ${totalPages} 页`, `Page ${page} of ${totalPages}`)}</strong>
              <small>{unavailable ? t("记录读取失败", "Records unavailable") : loading && !total ? t("正在读取记录", "Loading records") : t(`总计 ${total} 条`, `${total} total records`)}</small>
            </div>
            <button type="button" className="record-pager__to-top" inert={!returning} aria-hidden={!returning} aria-label={scrollToTopLabel} title={scrollToTopLabel} onClick={scrollToTop}>
              <Icon name="arrow_upward" size={20} />
            </button>
          </div>
          <button type="button" onClick={() => go(page + 1)} disabled={disabled || page >= totalPages} aria-label={t("下一页", "Next page")}><Icon name="chevron_right" size={20} /></button>
        </div>
        {hasDetails ? <div className="record-pager__details" inert={!docked} aria-hidden={!docked}>
          <div ref={options} className="record-pager__options">
            <div className="record-pager__pages">{pageItems(page, totalPages).map((item) => typeof item === "number" ?
              <button type="button" key={item} disabled={disabled} className={page === item ? "is-current" : ""} aria-current={page === item ? "page" : undefined} onClick={() => go(item)}>{item}</button> : <span key={item} aria-hidden="true">…</span>)}</div>
            <form onSubmit={(event) => { event.preventDefault(); go(Number(jump)); setJump(""); }}>
              <input disabled={disabled} inputMode="numeric" maxLength={7} value={jump} onChange={(event) => setJump(event.target.value.replace(/\D/g, ""))} aria-label={t("输入页码", "Enter page number")} placeholder={t("页码", "Page")} />
              <Button type="submit" compact disabled={disabled || !jump}>{t("跳转", "Go")}</Button>
            </form>
          </div>
        </div> : null}
      </nav>
    </div>
  </>;
}
