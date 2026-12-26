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

interface Props {
  onContinue: () => void;
}

export default function Message({ onContinue }: Props) {
  const [shown, setShown] = useState(0);
  const done = shown >= PARAGRAPHS.length;
  const total = PARAGRAPHS.reduce((s, p) => s + p.length, 0);
  const [skip, setSkip] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (skip) {
      setShown(PARAGRAPHS.length);
      return;
    }
    if (shown >= PARAGRAPHS.length) return;
    const id = window.setInterval(() => setShown((s) => s + 1), TICK_MS);
    return () => window.clearInterval(id);
  }, [shown, skip]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [shown]);

  // distribute revealed characters across paragraphs
  let budget = shown * CHARS_PER_TICK;
  if (skip || shown >= PARAGRAPHS.length) budget = total;

  let clickReady = false;
  const rendered = PARAGRAPHS.map((text, pi) => {
    if (clickReady) return { text, active: false, full: true };
    const start = PARAGRAPHS.slice(0, pi).reduce((s, p) => s + p.length, 0);
    if (budget >= start + text.length) return { text, active: false, full: true };
    clickReady = true;
    const visible = Math.max(0, budget - start);
    return { text: text.slice(0, visible), active: true, full: false };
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
          {rendered.map((p, i) => (
            <p key={i} className={p.full ? '' : 'caret'}>
              {p.text}
              {!p.full && <span className="sr-only"> </span>}
            </p>
          ))}
        </div>

        <div
          className={`mt-14 transition-all duration-1000 ${done ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'}`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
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
