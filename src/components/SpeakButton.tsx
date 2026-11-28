import { Square, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  isSpeechSynthesisSupported,
  speakJapaneseText,
  stopJapaneseSpeech,
} from '../utils/speech';

interface SpeakButtonProps {
  text: string;
  label?: string;
  compact?: boolean;
}

export function SpeakButton({
  text,
  label = 'Nghe phát âm ví dụ tiếng Nhật',
  compact = false,
}: SpeakButtonProps) {
  const [speaking, setSpeaking] = useState(false);
  const supported = isSpeechSynthesisSupported();

  useEffect(() => {
    return () => {
      if (speaking) {
        stopJapaneseSpeech();
      }
    };
  }, [speaking]);

  if (!supported || !text.trim()) return null;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (speaking) {
      stopJapaneseSpeech();
      setSpeaking(false);
      return;
    }
    const ok = speakJapaneseText(text, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
    if (ok) {
      setSpeaking(true);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={speaking ? 'Dừng đọc ví dụ tiếng Nhật' : label}
      aria-pressed={speaking}
      title={speaking ? 'Dừng đọc' : 'Nghe phát âm tiếng Nhật'}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs font-medium'
      } ${
        speaking
          ? 'bg-indigo-tint text-indigo-ink border-indigo-border'
          : 'bg-surface text-ink-muted border-hairline-strong hover:border-indigo-ink/50 hover:text-indigo-ink'
      }`}
    >
      {speaking ? (
        <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
      ) : (
        <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      {!compact && <span>Nghe</span>}
    </button>
  );
}
