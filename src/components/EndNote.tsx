import Particles from './Particles';

interface Props {
  onReplay: () => void;
}

export default function EndNote({ onReplay }: Props) {
  return (
    <div className="scene active flex flex-col items-center justify-center overflow-hidden bg-ink px-7 text-center">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(35,30,22,0.5),rgba(5,5,5,0)_65%)]" aria-hidden />
      <Particles density={32} />

      <div className="relative z-10 flex max-w-xl flex-col items-center">
        <p className="rise text-[10px] font-medium uppercase tracking-[0.3em] text-champagne-300/80">
          A little note before the year ends
        </p>
        <div className="gold-rule rise my-8 w-24" />
        <h1 className="rise font-serif text-4xl leading-tight text-neutral-100 sm:text-5xl">
          Thank you for being a part of my 2026.
        </h1>
        <p className="rise mt-7 max-w-md font-serif text-lg italic leading-relaxed text-neutral-400 sm:text-xl">
          I'm glad our paths crossed. Wishing you a beautiful year ahead. ✨
        </p>
        <button
          type="button"
          onClick={onReplay}
          className="rise mt-14 min-h-11 border-b border-champagne-300/40 pb-1 font-serif text-base italic text-champagne-200 transition-colors hover:border-champagne-300 hover:text-champagne-100"
        >
          See the portrait again
        </button>
      </div>
      <p className="absolute bottom-8 z-10 text-[10px] uppercase tracking-[0.25em] text-neutral-700">
        Made with care · December 2026
      </p>
    </div>
  );
}
