/**
 * Ambient background particles — very subtle drifting motes with a warm glow.
 * Rendered once per scene behind the content, respects prefers-reduced-motion.
 */
import { useEffect, useRef } from 'react';

interface Mote {
  x: number;
  y: number;
  s: number;
  p: number;
  speed: number;
  warm: number;
}

export default function Particles({ density = 70 }: { density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let W = 0;
    let H = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const motes: Mote[] = Array.from({ length: density }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.3 + Math.random() * 1.1,
      p: Math.random() * Math.PI * 2,
      speed: 0.2 + Math.random() * 0.8,
      warm: Math.random(),
    }));

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = `${W}px`;
      canvas.style.height = `${H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, W, H);
      for (const d of motes) {
        const x = ((d.x + t * 0.006 * d.speed) % 1.05) * W - 8;
        const y = (((d.y - t * 0.009 * d.speed) % 1) + 1) % 1 * H;
        const sway = Math.sin(t * 0.4 + d.p) * 6;
        const tw = reduced ? 0.5 : 0.35 + 0.3 * Math.sin(t * 0.9 + d.p * 3);
        const a = 0.18 + tw * 0.4;
        const r = d.s * 1.7;
        const g = ctx.createRadialGradient(x + sway, y, 0, x + sway, y, r * 4);
        const col = d.warm > 0.6 ? '221,193,133' : '255,255,255';
        g.addColorStop(0, `rgba(${col},${a})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x + sway - r * 4, y - r * 4, r * 8, r * 8);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [density]);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0" aria-hidden />;
}
