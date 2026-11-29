export interface ScrollContainerMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
  overflowY: string;
  overflowX: string;
}

const SCROLLABLE_OVERFLOW = new Set(['auto', 'scroll', 'overlay']);

const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'PageUp',
  'PageDown',
  'Home',
  'End',
  ' ',
  'Spacebar',
]);

/**
 * Checks whether a DOM container can genuinely consume a wheel/touch scroll delta
 * in the requested direction without chaining to the background document.
 */
export function canElementScrollInDirection(
  metrics: ScrollContainerMetrics,
  deltaY: number,
  deltaX = 0
): boolean {
  const absY = Math.abs(deltaY);
  const absX = Math.abs(deltaX);

  if (absY >= absX && absY > 0) {
    if (!SCROLLABLE_OVERFLOW.has(metrics.overflowY)) return false;
    if (metrics.scrollHeight <= metrics.clientHeight + 1) return false;
    if (deltaY < 0) return metrics.scrollTop > 0;
    if (deltaY > 0) return metrics.scrollTop + metrics.clientHeight < metrics.scrollHeight - 1;
    return false;
  }

  if (absX > 0) {
    if (!SCROLLABLE_OVERFLOW.has(metrics.overflowX)) return false;
    if (metrics.scrollWidth <= metrics.clientWidth + 1) return false;
    if (deltaX < 0) return metrics.scrollLeft > 0;
    if (deltaX > 0) return metrics.scrollLeft + metrics.clientWidth < metrics.scrollWidth - 1;
    return false;
  }

  return false;
}

export interface KeyScrollCheckInput {
  key: string;
  targetInDialog: boolean;
  targetIsEditable: boolean;
  targetIsInteractiveButton: boolean;
  targetInScrollableInsideDialog: boolean;
}

/**
 * Determines whether a keyboard scroll key should be prevented while a modal dialog
 * is open so the background document cannot scroll, without interfering with typing,
 * button activation, or scrolling inside scrollable dialog containers.
 */
export function shouldBlockKeyScroll(input: KeyScrollCheckInput): boolean {
  if (!SCROLL_KEYS.has(input.key)) return false;
  if (input.targetIsEditable) return false;

  // Never block Space from activating a focused button/link inside the dialog
  if (
    input.targetInDialog &&
    input.targetIsInteractiveButton &&
    (input.key === ' ' || input.key === 'Spacebar')
  ) {
    return false;
  }

  if (!input.targetInDialog) return true;
  return !input.targetInScrollableInsideDialog;
}
