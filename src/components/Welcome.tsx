import Button from './Button';
import Particles from './Particles';

interface Props {
  onOpen: () => void;
}

export default function Welcome({ onOpen }: Props) {
  return (
    <div className="scene active flex flex-col items-center justify-center overflow-hidden bg-ink px-6 text-center">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(35,30,22,0.55),rgba(5,5,5,0)_65%)]" aria-hidden />
      <Particles />

      <div className="relative z-10 flex max-w-3xl flex-col items-center">
        <p className="rise text-[11px] font-medium uppercase tracking-widest2 text-champagne-300/90" style={{ animationDelay: '0.2s' }}>
          A Little Year-End Note · 2026
        </p>

        <div className="gold-rule rise my-8 w-40" style={{ animationDelay: '0.5s' }} />

        <h1
          className="rise font-serif text-4xl leading-[1.2] text-neutral-100 sm:text-5xl md:text-6xl"
          style={{ animationDelay: '0.7s' }}
        >
          &ldquo;Some meetings make a&nbsp;year memorable.&rdquo;
        </h1>

        <p className="rise mt-7 font-serif text-lg italic text-neutral-400 sm:text-xl" style={{ animationDelay: '1.1s' }}>
          &ldquo;And I&rsquo;m glad our paths crossed this year.&rdquo;
        </p>

        <div className="rise mt-14" style={{ animationDelay: '1.6s' }}>
          <Button onClick={onOpen}>
            Open Your Little Surprise
            <span aria-hidden className="text-base normal-case tracking-normal">✨</span>
          </Button>
        </div>
      </div>

      <p className="rise absolute bottom-8 z-10 text-[10px] uppercase tracking-[0.3em] text-neutral-600" style={{ animationDelay: '2.2s' }}>
        Made with care · December 2026
      </p>
    </div>
  );
}
