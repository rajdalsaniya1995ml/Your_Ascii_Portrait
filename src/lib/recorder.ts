/**
 * Records the live portrait canvas as a looping WebM video.
 * Falls back gracefully when the browser cannot encode WebM.
 */
export interface RecordResult {
  ok: boolean;
  reason?: string;
  blob?: Blob;
}

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const SECONDS = 8;

export function canRecordWebM(): boolean {
  return typeof MediaRecorder !== 'undefined' && !!findMimeType();
}

function findMimeType(): string | undefined {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m));
}

/**
 * Records ~8 seconds off the canvas at 1920x1080 / 30fps. The animation itself
 * loops continuously (breathing, blinking, wind all keep running), so any
 * 8-second slice plays back as a seamless-ish loop.
 */
export function recordCanvas(canvas: HTMLCanvasElement, seconds = SECONDS): Promise<RecordResult> {
  return new Promise((resolve) => {
    if (!canRecordWebM()) {
      resolve({ ok: false, reason: 'This browser cannot encode WebM video. A high-resolution PNG has been saved instead.' });
      return;
    }
    const mimeType = findMimeType()!;
    const stream = canvas.captureStream(FPS);
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onerror = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve({ ok: false, reason: 'Video recording failed unexpectedly. A PNG has been saved instead.' });
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve({ ok: true, blob: new Blob(chunks, { type: mimeType }) });
    };
    recorder.start(250);
    window.setTimeout(() => {
      if (recorder.state !== 'inactive') recorder.stop();
    }, seconds * 1000);
  });
}

export const RECORD_TARGET = { WIDTH, HEIGHT, FPS, SECONDS };
