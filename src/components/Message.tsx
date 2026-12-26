import { useEffect, useRef, useState } from 'react';
import Particles from './Particles';

const PARAGRAPHS = [
  'Before this year comes to an end, I wanted to make something a little different for you.',
  "We first crossed paths in May 2026, and although we're still getting to know each other, I'm genuinely glad that our paths crossed.",
  'Thank you for the conversations, the smiles, and the little moments along the way.',
  "I don't know what the coming year has in store, but I'm glad we got to know each other this year.",
  "Here's a little something made just for you. ✨",
];

const CHARS_PER_TICK = 2;
const TICK_MS = 26;
const TOTAL_CHARS = PARAGRAPHS.reduce((sum, paragraph) => sum + paragraph.length, 0);

interface Props {
  onContinue: () => void;
}

export default function Message({ onContinue }: Props) {
  const [revealedChars, setRevealedChars] = useState(0);
  const [skip, setSkip] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const done = skip || revealedChars >= TOTAL_CHARS;

  useEffect(() => {
    if (done) return;

    const id = window.setInterval(() => {
      setRevealedChars((current) => Math.min(TOTAL_CHARS, current + CHARS_PER_TICK));
    }, TICK_MS);

    return () => window.clearInterval(id);
  }, [done]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'auto' });
  }, [revealedChars]);

  let offset = 0;
  const rendered = PARAGRAPHS.map((paragraph) => {
    const start = offset;
    const end = start + paragraph.length;
    offset = end;

    const visibleChars = skip
      ? paragraph.length
      : Math.max(0, Math.min(paragraph.length, revealedChars - start));
    const full = visibleChars === paragraph.length;

    return {
      text: paragraph.slice(0, visibleChars),
      visible: visibleChars > 0,
      full,
    };
  });

  return (
    <div
      className="scene active flex flex-col items-center overflow-hidden bg-ink"
      onClick={() => !done && setSkip(true)}
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(35,30,22,0.4),rgba(5,5,5,0)_60%)]" aria-hidden />
      <Particles density={40} />

      <div ref={scrollRef} className="relative z-10 flex h-full w-full max-w-2xl flex-col justify-center overflow-y-auto px-6 py-16">
        <p className="rise text-[11px] font-medium uppercase tracking-widest2 text-champagne-300/80">
          December · 2026
        </p>
        <div className="gold-rule rise my-7 w-28" style={{ animationDelay: '0.2s' }} />

        <div className="space-y-7 font-serif text-xl leading-[1.65] text-neutral-300 sm:text-2xl">
          {rendered.map((paragraph, index) =>
            paragraph.visible ? (
              <p key={index} className={!paragraph.full ? 'caret' : ''}>
                {paragraph.text}
              </p>
            ) : null,
          )}
        </div>

        <div
          className={`mt-14 transition-all duration-1000 ${done ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'}`}
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onContinue();
            }}
            className="group inline-flex items-center gap-3 font-serif text-xl italic text-champagne-200 transition-colors duration-300 hover:text-champagne-100"
          >
            <span className="border-b border-champagne-300/30 pb-1 transition-colors group-hover:border-champagne-300/70">
              Continue to your surprise
            </span>
            <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1.5">→</span>
          </button>
        </div>
      </div>
    </div>
  );
}
