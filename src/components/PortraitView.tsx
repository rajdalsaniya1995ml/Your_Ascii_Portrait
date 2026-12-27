import { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Maximize,
  Minimize,
  Palette,
  Download,
  Crosshair,
  X,
  Film,
} from 'lucide-react';
import { AsciiEngine } from '@/lib/asciiEngine';
import { PaletteId, PortraitSettings } from '@/lib/asciiTypes';
import { canRecordWebM, recordCanvas } from '@/lib/recorder';

/**
 * Her photo: add the image at public/portrait.jpg in the repo (GitHub) and it is
 * used automatically. Best results: a well-lit face on a plain light background.
 */
const PORTRAIT_SRC = '/portrait.jpg';
const CALIBRATION_KEY = 'your-ascii-portrait:calibration:v1';

const PALETTES: { id: PaletteId; label: string }[] = [
  { id: 'color', label: 'Original' },
  { id: 'mono', label: 'Monochrome' },
  { id: 'cyan', label: 'Cyan' },
  { id: 'champagne', label: 'Champagne' },
];

interface Props {
  initialSettings: PortraitSettings;
}

export default function PortraitView({ initialSettings }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<AsciiEngine | null>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);
  const [palette, setPalette] = useState<PaletteId>('color');
  const [showDownload, setShowDownload] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [calib, setCalib] = useState<{ active: boolean; step: number; message: string } | null>(null);
  const [toast, setToast] = useState('');
  const [downloading, setDownloading] = useState(false);
  const toastTimer = useRef(0);

  const showToast = (msg: string, ms = 6000) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    if (msg) toastTimer.current = window.setTimeout(() => setToast(''), ms);
  };

  // create engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const engine = new AsciiEngine(canvas, {
      settings: initialSettings,
      palette: 'color',
      reducedMotion: reduced,
    });
    engineRef.current = engine;

    const image = new Image();
    image.onload = () => {
      engine.start(image);
      setReady(true);
    };
    image.onerror = () =>
      showToast('The portrait photo (public/portrait.jpg) could not be loaded. Add it to the project and reload.', 12000);
    image.src = PORTRAIT_SRC;

    // Listen at window level so pointer tracking continues over the UI overlays
    // (calibration button, palette dots and bottom controls), not only over the
    // canvas/wrapper event target.
    const handleWindowPointerMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) {
        engine.mouseLeft();
        return;
      }
      engine.setMouse(event.clientX - rect.left, event.clientY - rect.top);
    };
    const handleWindowPointerLeave = () => engine.mouseLeft();
    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    window.addEventListener('pointerleave', handleWindowPointerLeave);

    let resizeTimer = 0;
    const debounced = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => engine.build(), 180);
    };
    window.addEventListener('resize', debounced);
    window.addEventListener('orientationchange', debounced);
    window.visualViewport?.addEventListener('resize', debounced);
    const onFsChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);

    return () => {
      window.removeEventListener('resize', debounced);
      window.removeEventListener('orientationchange', debounced);
      window.visualViewport?.removeEventListener('resize', debounced);
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerleave', handleWindowPointerLeave);
      document.removeEventListener('fullscreenchange', onFsChange);
      window.clearTimeout(resizeTimer);
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const canvasPoint = (e: React.PointerEvent): [number, number] => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return [e.clientX, e.clientY];
    return [e.clientX - rect.left, e.clientY - rect.top];
  };

  const pointerDown = (e: React.PointerEvent) => {
    const engine = engineRef.current;
    if (!engine) return;
    const [x, y] = canvasPoint(e);
    if (calib?.active && !calib.message.startsWith('done')) {
      const result = engine.calibClick(x, y);
      if (result === 'done') {
        // Store only normalized calibration coordinates, never the photograph.
        // This lets the portrait reopen with the same eye and face settings.
        try {
          localStorage.setItem(CALIBRATION_KEY, JSON.stringify(engine.getSettings()));
        } catch {
          showToast('Calibration works for this session, but this browser could not save it for next time.', 7000);
        }
        setCalib({ active: true, step: 3, message: 'done' });
        showToast('Calibration saved on this device. Blinking and eye-tracking are on.', 5000);
      } else {
        setCalib({ active: true, step: engine.calib?.step ?? 0, message: result });
      }
      return;
    }
    engine.click(x, y);
  };

  const startCalib = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.beginCalibration();
    setCalib({ active: true, step: 0, message: `Click ${engine.calibStepLabel()}` });
  };
  const cancelCalib = () => {
    engineRef.current?.cancelCalibration();
    setCalib(null);
  };

  const togglePause = () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.isPaused()) {
      engine.resume();
      setPaused(false);
    } else {
      engine.pause();
      setPaused(true);
    }
  };

  const replay = () => {
    engineRef.current?.replay();
    setPaused(false);
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else wrapRef.current?.requestFullscreen?.().catch(() => showToast('Fullscreen is not available here.'));
  };

  const cyclePalette = () => {
    const next = PALETTES[(PALETTES.findIndex((p) => p.id === palette) + 1) % PALETTES.length];
    setPalette(next.id);
    engineRef.current?.setPalette(next.id);
  };

  const downloadPNG = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const url = engine.exportPNG(1920);
    const a = document.createElement('a');
    a.download = 'ascii-portrait.png';
    a.href = url;
    a.click();
    showToast('Saved as a high-resolution PNG.');
  };

  const downloadVideo = async () => {
    const engine = engineRef.current;
    const canvas = canvasRef.current;
    if (!engine || !canvas || downloading) return;
    setDownloading(true);
    engine.resume();
    setPaused(false);
    try {
      if (!canRecordWebM()) {
        downloadPNG();
        showToast('This browser cannot encode video, so a high-resolution PNG was saved instead.', 8000);
        return;
      }
      showToast('Recording about 8 seconds of animation… keep this tab visible.', 9000);
      const result = await recordCanvas(canvas, 8);
      if (result.ok && result.blob) {
        const url = URL.createObjectURL(result.blob);
        const a = document.createElement('a');
        a.download = 'ascii-portrait.webm';
        a.href = url;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        showToast('Animated portrait saved as 1920 × 1080 WebM video.');
      } else {
        downloadPNG();
        showToast(result.reason || 'Video encoding failed — a PNG was saved instead.', 9000);
      }
    } finally {
      setDownloading(false);
    }
  };

  const calibDone = calib?.message === 'done';

  return (
    <div ref={wrapRef} className="scene active bg-ink">
      <canvas
        ref={canvasRef}
        id="portrait-canvas"
        onPointerDown={pointerDown}
      />

     {/* Responsive heading: side caption on desktop, above portrait on phones */}
      <div className="pointer-events-none absolute inset-x-0 top-[calc(env(safe-area-inset-top)+0.9rem)] z-[5] flex justify-center px-5 text-center lg:hidden">
        <p className="font-serif text-[10px] tracking-[0.1em] text-champagne-100/75 sm:text-xs">
          Best person I met in 2026
        </p>
      </div>
      <div className="pointer-events-none absolute right-[3.5%] top-1/2 z-[5] hidden w-[21%] -translate-y-1/2 text-center lg:block">
        <p className="font-serif text-xs leading-relaxed tracking-[0.12em] text-champagne-100/75 xl:text-sm">
          Best person<br />I met in 2026
        </p>
      </div>

      {/* calibrate entry */}
      <div className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] z-10 sm:right-6 sm:top-6">
        <button
          type="button"
          onClick={startCalib}
          className="pointer-events-auto flex min-h-10 items-center gap-2 rounded-full border border-white/10 bg-black/55 px-3 py-2 text-[10px] uppercase tracking-[0.12em] text-neutral-300 backdrop-blur transition hover:border-champagne-300/40 hover:text-champagne-100 sm:px-4 sm:text-[11px] sm:tracking-[0.2em]"
        >
          <Crosshair size={13} /> Calibrate eyes
        </button>
      </div>

      {/* bottom controls */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-center justify-center px-2 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] sm:p-6">
        <div className="pointer-events-auto flex max-w-[calc(100vw-1rem)] items-center justify-center gap-0.5 rounded-full border border-white/10 bg-black/60 p-1 backdrop-blur-md sm:gap-1.5 sm:p-1.5">
          <IconButton label={paused ? 'Resume animation' : 'Pause animation'} onClick={togglePause}>
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </IconButton>
          <IconButton label="Replay reveal" onClick={replay}>
            <RotateCcw size={15} />
          </IconButton>
          <IconButton label="Switch colour palette" onClick={cyclePalette}>
            <Palette size={15} />
          </IconButton>
          <IconButton label="Fullscreen" onClick={toggleFullscreen}>
            {fullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
          </IconButton>
          <div className="mx-1 h-5 w-px bg-white/10" />
          <div className="relative">
            <IconButton label="Download" onClick={() => setShowDownload((v) => !v)} active={showDownload}>
              <Download size={15} />
            </IconButton>
            {showDownload && (
              <div className="absolute bottom-14 left-1/2 w-60 -translate-x-1/2 rounded-xl border border-white/10 bg-black/90 p-4 backdrop-blur-md">
                <p className="mb-3 text-[10px] uppercase tracking-[0.25em] text-neutral-500">Save the portrait</p>
                <button
                  type="button"
                  onClick={() => {
                    setShowDownload(false);
                    downloadPNG();
                  }}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-neutral-200 transition hover:bg-white/10"
                >
                  <Download size={14} className="text-champagne-300" /> Still image (PNG)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDownload(false);
                    downloadVideo();
                  }}
                  disabled={downloading}
                  className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm text-neutral-200 transition hover:bg-white/10 disabled:opacity-40"
                >
                  <Film size={14} className="text-champagne-300" />
                  {downloading ? 'Recording…' : 'Animated video (WebM)'}
                </button>
                <p className="mt-2 px-3 text-[10px] leading-relaxed text-neutral-600">
                  Exports an 8-second, 1080p video at 30 FPS. Keep this tab open while recording.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* palette quick-switch dots */}
      <div className="pointer-events-none absolute left-4 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-3 sm:flex sm:left-6">
        {PALETTES.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setPalette(p.id);
              engineRef.current?.setPalette(p.id);
            }}
            aria-label={`${p.label} palette`}
            className={`pointer-events-auto h-3.5 w-3.5 rounded-full border transition-all duration-300 ${
              palette === p.id ? 'scale-125 border-champagne-200' : 'border-white/25 hover:border-white/60'
            }`}
            style={{
              background:
                p.id === 'mono'
                  ? '#e8e8e8'
                  : p.id === 'cyan'
                    ? '#7fd4e2'
                    : p.id === 'champagne'
                      ? '#ddc185'
                      : 'conic-gradient(#c98a7d, #7d9c98, #d8c49a, #c98a7d)',
            }}
          />
        ))}
      </div>

      {/* calibration guide */}
      {calib?.active && (
        <div className="absolute inset-x-0 top-20 z-10 flex justify-center px-4">
          <div className="flex max-w-[min(92vw,680px)] items-center gap-4 rounded-2xl border border-champagne-300/30 bg-black/85 px-5 py-3 backdrop-blur">
            {calibDone ? (
              <>
                <span className="text-sm text-champagne-100">Calibration saved on this device ✓</span>
                <button type="button" onClick={() => setCalib(null)} aria-label="Close calibration message" className="text-neutral-400 transition hover:text-white">
                  <X size={15} />
                </button>
              </>
            ) : (
              <>
                <span className="text-sm text-neutral-200" aria-live="polite">{calib.message}</span>
                <button type="button" onClick={cancelCalib} className="text-[11px] uppercase tracking-widest text-neutral-500 transition hover:text-neutral-200">
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* toast */}
      {toast && !calib?.active && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 z-10 flex justify-center px-6">
          <p role="status" aria-live="polite" className="max-w-md rounded-lg border border-white/10 bg-black/80 px-5 py-3 text-center text-sm text-neutral-300 backdrop-blur">
            {toast}
          </p>
        </div>
      )}

      {/* first-time hint */}
      {ready && !calib && (
        <p className="pointer-events-none absolute inset-x-0 bottom-20 z-0 text-center text-[11px] uppercase tracking-[0.25em] text-neutral-700">
          {engineRef.current?.hasEyeCalibration()
          }
        </p>
      )}
    </div>
  );
}

function IconButton({
  children,
  label,
  onClick,
  active,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`flex h-10 w-10 items-center justify-center rounded-full transition-all duration-300 ${
        active ? 'bg-champagne-300/20 text-champagne-200' : 'text-neutral-400 hover:bg-white/10 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}
