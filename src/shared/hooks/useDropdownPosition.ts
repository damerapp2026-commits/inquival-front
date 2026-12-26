import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';

const EDGE = 8;
const GAP = 5;
const MAX_HEIGHT = 256;

export function dropdownContainer(anchor: HTMLElement | null) {
  return anchor?.closest('[aria-modal="true"]') ?? document.body;
}

export function useDropdownPosition(anchor: RefObject<HTMLElement>, open: boolean, menuWidth?: number) {
  const [position, setPosition] = useState<CSSProperties | null>(null);

  useLayoutEffect(() => {
    const element = anchor.current;
    if (!open || !element) return;
    const viewport = window.visualViewport;
    let visible = true;
    const update = () => {
      const rect = element.getBoundingClientRect();
      const leftEdge = (viewport?.offsetLeft ?? 0) + EDGE;
      const topEdge = (viewport?.offsetTop ?? 0) + EDGE;
      const rightEdge = leftEdge + (viewport?.width ?? document.documentElement.clientWidth) - 2 * EDGE;
      const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight) - 2 * EDGE;
      if (!visible || !rect.width || rect.bottom <= topEdge || rect.top >= bottomEdge) {
        setPosition(null);
        return;
      }
      const width = Math.min(menuWidth ?? Math.max(160, rect.width), rightEdge - leftEdge);
      const left = Math.max(leftEdge, Math.min(menuWidth ? rect.right - width : rect.left, rightEdge - width));
      const above = rect.top - topEdge - GAP;
      const below = bottomEdge - rect.bottom - GAP;
      const upward = below < MAX_HEIGHT && above > below;
      setPosition({
        position: 'fixed', left, width, zIndex: 100,
        maxHeight: Math.max(0, Math.min(MAX_HEIGHT, upward ? above : below)),
        top: upward ? rect.top - GAP : rect.bottom + GAP,
        transform: upward ? 'translateY(-100%)' : undefined,
      });
    };
    const onScroll = (event: Event) => {
      const target = event.target;
      if (target === window || target === document || (target instanceof Element && target.contains(element))) update();
    };
    update();
    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update);
    resize?.observe(element);
    const intersection = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    intersection?.observe(element);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', update);
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    return () => {
      resize?.disconnect();
      intersection?.disconnect();
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', update);
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
    };
  }, [anchor, open, menuWidth]);

  return open ? position : null;
}

export function scrollDropdownOption(panel: HTMLElement | null, option: HTMLElement | null) {
  if (!panel || !option) return;
  const bounds = panel.getBoundingClientRect();
  const item = option.getBoundingClientRect();
  if (item.top < bounds.top) panel.scrollTop -= bounds.top - item.top;
  else if (item.bottom > bounds.bottom) panel.scrollTop += item.bottom - bounds.bottom;
}
