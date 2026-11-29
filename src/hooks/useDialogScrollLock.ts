import { useEffect, type RefObject } from 'react';
import { canElementScrollInDirection, shouldBlockKeyScroll } from '../utils/scrollLock';

interface LockEntry {
  id: symbol;
  getElement: () => HTMLElement | null;
}

const activeStack: LockEntry[] = [];
let lockedScrollY = 0;
let lockedScrollX = 0;
let isLocked = false;
let lastTouchY = 0;
let lastTouchX = 0;
let isRestoringScroll = false;

function getTopDialogElement(): HTMLElement | null {
  for (let i = activeStack.length - 1; i >= 0; i -= 1) {
    const el = activeStack[i].getElement();
    if (el) return el;
  }
  return null;
}

function getElementMetrics(el: HTMLElement) {
  const style = window.getComputedStyle(el);
  return {
    scrollTop: el.scrollTop,
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
    scrollLeft: el.scrollLeft,
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
    overflowY: style.overflowY,
    overflowX: style.overflowX,
  };
}

function canScrollWithinDialog(
  target: EventTarget | null,
  dialogEl: HTMLElement | null,
  deltaY: number,
  deltaX = 0
): boolean {
  if (!dialogEl || !(target instanceof Node)) return false;
  if (!dialogEl.contains(target)) return false;

  let node: HTMLElement | null =
    target instanceof HTMLElement ? target : target.parentElement;

  while (node) {
    const metrics = getElementMetrics(node);
    if (canElementScrollInDirection(metrics, deltaY, deltaX)) {
      return true;
    }
    if (node === dialogEl) break;
    node = node.parentElement;
  }

  return false;
}

function hasScrollableAncestorInsideDialog(
  target: EventTarget | null,
  dialogEl: HTMLElement | null
): boolean {
  if (!dialogEl || !(target instanceof Node) || !dialogEl.contains(target)) return false;
  let node: HTMLElement | null =
    target instanceof HTMLElement ? target : target.parentElement;

  while (node) {
    const style = window.getComputedStyle(node);
    const canY =
      (style.overflowY === 'auto' || style.overflowY === 'scroll' || style.overflowY === 'overlay') &&
      node.scrollHeight > node.clientHeight + 1;
    if (canY) return true;
    if (node === dialogEl) break;
    node = node.parentElement;
  }

  return false;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

function isInteractiveButtonElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest('button, a[href], [role="button"]'));
}

function handleWheel(e: WheelEvent) {
  if (e.ctrlKey) return; // Allow browser pinch-zoom
  const dialogEl = getTopDialogElement();
  if (!canScrollWithinDialog(e.target, dialogEl, e.deltaY, e.deltaX)) {
    e.preventDefault();
  }
}

function handleTouchStart(e: TouchEvent) {
  if (e.touches.length === 1) {
    lastTouchY = e.touches[0].clientY;
    lastTouchX = e.touches[0].clientX;
  }
}

function handleTouchMove(e: TouchEvent) {
  if (e.touches.length !== 1) return;
  const currentY = e.touches[0].clientY;
  const currentX = e.touches[0].clientX;
  const deltaY = lastTouchY - currentY;
  const deltaX = lastTouchX - currentX;
  lastTouchY = currentY;
  lastTouchX = currentX;

  const dialogEl = getTopDialogElement();
  if (!canScrollWithinDialog(e.target, dialogEl, deltaY, deltaX)) {
    e.preventDefault();
  }
}

function handleKeyDown(e: KeyboardEvent) {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  const dialogEl = getTopDialogElement();
  const targetInDialog =
    Boolean(dialogEl && e.target instanceof Node && dialogEl.contains(e.target));

  if (
    shouldBlockKeyScroll({
      key: e.key,
      targetInDialog,
      targetIsEditable: isEditableElement(e.target),
      targetIsInteractiveButton: isInteractiveButtonElement(e.target),
      targetInScrollableInsideDialog: hasScrollableAncestorInsideDialog(e.target, dialogEl),
    })
  ) {
    e.preventDefault();
  }
}

function handleWindowScroll() {
  if (isRestoringScroll) return;
  if (window.scrollY !== lockedScrollY || window.scrollX !== lockedScrollX) {
    isRestoringScroll = true;
    window.scrollTo({
      top: lockedScrollY,
      left: lockedScrollX,
      behavior: 'instant',
    });
    isRestoringScroll = false;
  }
}

function attachGlobalScrollLock() {
  if (isLocked || typeof window === 'undefined') return;
  isLocked = true;
  lockedScrollY = window.scrollY;
  lockedScrollX = window.scrollX;

  // Keep global scrollbar visible (never hide via overflow: hidden) while disabling background scroll
  window.addEventListener('wheel', handleWheel, { passive: false, capture: true });
  window.addEventListener('touchstart', handleTouchStart, { passive: true, capture: true });
  window.addEventListener('touchmove', handleTouchMove, { passive: false, capture: true });
  window.addEventListener('keydown', handleKeyDown, { passive: false });
  window.addEventListener('scroll', handleWindowScroll, { passive: true });
}

function detachGlobalScrollLock() {
  if (!isLocked || typeof window === 'undefined') return;
  isLocked = false;
  window.removeEventListener('wheel', handleWheel, { capture: true });
  window.removeEventListener('touchstart', handleTouchStart, { capture: true });
  window.removeEventListener('touchmove', handleTouchMove, { capture: true });
  window.removeEventListener('keydown', handleKeyDown);
  window.removeEventListener('scroll', handleWindowScroll);
}

/**
 * Allows intentional programmatic navigation (e.g. clicking a search result or flashcard link)
 * to scroll the window cleanly even while a closing dialog's effect cleanup is queued.
 */
export function scrollWindowSafely(top: number, left = 0) {
  if (typeof window === 'undefined') return;
  if (isLocked) {
    lockedScrollY = top;
    lockedScrollX = left;
  }
  window.scrollTo({ top, left, behavior: 'instant' });
}

/**
 * Disables background page scrolling while a modal dialog/drawer is open WITHOUT
 * hiding the global scrollbar (preventing horizontal layout shift or visual flicker).
 * Scrolling inside scrollable regions of the dialog remains smooth and self-contained.
 */
export function useDialogScrollLock(
  open: boolean,
  dialogRef: RefObject<HTMLElement | null>
) {
  useEffect(() => {
    if (!open) return;
    const entry: LockEntry = {
      id: Symbol('dialog-scroll-lock'),
      getElement: () => dialogRef.current,
    };
    activeStack.push(entry);
    if (activeStack.length === 1) {
      attachGlobalScrollLock();
    }

    return () => {
      const idx = activeStack.findIndex((item) => item.id === entry.id);
      if (idx !== -1) {
        activeStack.splice(idx, 1);
      }
      if (activeStack.length === 0) {
        detachGlobalScrollLock();
      }
    };
  }, [open, dialogRef]);
}
