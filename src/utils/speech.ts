/**
 * Strip editorial symbols and parenthetical glosses so Japanese Web Speech API
 * reads example sentences naturally.
 */
export function cleanJapaneseForSpeech(rawText: string): string {
  return rawText
    .replace(/^[①②③④⑤⑥⑦⑧⑨⑩•・○×△◎]+\s*/g, '')
    .replace(/^(?:[ABＡＢ]\s*[:：]\s*)/g, '')
    .replace(/\s*\([^)]*[a-zA-ZÀ-ỹ][^)]*\)/g, '')
    .replace(/\s*（[^）]*[a-zA-ZÀ-ỹ][^）]*）/g, '')
    .replace(/[×○△◎]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

let activeUtterance: SpeechSynthesisUtterance | null = null;

export function stopJapaneseSpeech(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancellation edge cases
  }
  activeUtterance = null;
}

export function speakJapaneseText(
  rawText: string,
  callbacks?: {
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const cleaned = cleanJapaneseForSpeech(rawText);
  if (!cleaned) return false;

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'ja-JP';
    utterance.rate = 0.94;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const jaVoice =
      voices.find((v) => v.lang.toLowerCase() === 'ja-jp' && v.localService) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
    if (jaVoice) {
      utterance.voice = jaVoice;
    }

    utterance.onstart = () => callbacks?.onStart?.();
    utterance.onend = () => {
      if (activeUtterance === utterance) activeUtterance = null;
      callbacks?.onEnd?.();
    };
    utterance.onerror = () => {
      if (activeUtterance === utterance) activeUtterance = null;
      callbacks?.onError?.();
    };

    activeUtterance = utterance;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    callbacks?.onError?.();
    return false;
  }
}
