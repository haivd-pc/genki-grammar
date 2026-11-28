export type ReaderShortcutAction =
  | 'prev'
  | 'next'
  | 'bookmark'
  | 'master'
  | 'toggle_recall';

export interface ShortcutEventLike {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  targetTagName?: string | null;
  targetIsContentEditable?: boolean;
}

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'OPTION']);

export function resolveReaderShortcut(
  event: ShortcutEventLike,
  isBlockedByModal = false
): ReaderShortcutAction | null {
  if (isBlockedByModal) return null;
  if (event.metaKey || event.ctrlKey || event.altKey) return null;

  const tag = event.targetTagName?.toUpperCase() ?? '';
  if (EDITABLE_TAGS.has(tag) || event.targetIsContentEditable) {
    return null;
  }

  switch (event.key) {
    case 'ArrowLeft':
    case 'k':
    case 'K':
      return 'prev';
    case 'ArrowRight':
    case 'j':
    case 'J':
      return 'next';
    case 'b':
    case 'B':
      return 'bookmark';
    case 'm':
    case 'M':
      return 'master';
    case 'h':
    case 'H':
      return 'toggle_recall';
    default:
      return null;
  }
}
