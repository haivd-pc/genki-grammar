import { Eye } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

interface RecallMaskProps {
  active: boolean;
  resetKey: string;
  revealLabel: string;
  children: ReactNode;
  inline?: boolean;
}

export function RecallMask({
  active,
  resetKey,
  revealLabel,
  children,
  inline = false,
}: RecallMaskProps) {
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
  }, [resetKey, active]);

  if (!active || revealed) {
    return <>{children}</>;
  }

  return (
    <button
      type="button"
      onClick={() => setRevealed(true)}
      className={`group w-full text-left rounded-lg border border-dashed border-indigo-border bg-indigo-tint/35 hover:bg-indigo-tint/60 hover:border-indigo-ink/50 transition-colors cursor-pointer ${
        inline ? 'px-3 py-2' : 'px-4 py-3.5'
      }`}
    >
      <span className="inline-flex items-center gap-2 text-xs font-medium text-indigo-ink">
        <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{revealLabel}</span>
      </span>
    </button>
  );
}
