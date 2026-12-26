/**
 * Records the live portrait as a 1920x1080 WebM video.
 * The visible portrait canvas is copied proportionally to a dedicated export
 * canvas so the encoded video's intrinsic dimensions are always correct.
 */
export interface RecordResult {
  ok: boolean;
  reason?: string;
  blob?: Blob;
  width?: number;
  height?: number;
  fps?: number;
  seconds?: number;
}

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;
const SECONDS = 8;
const BITRATE = 8_000_000;

function findMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }

  return [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ].find((type) => MediaRecorder.isTypeSupported(type));
}

export function canRecordWebM(): boolean {
  return typeof HTMLCanvasElement !== 'undefined'
    && typeof HTMLCanvasElement.prototype.captureStream === 'function'
    && typeof MediaRecorder !== 'undefined'
    && !!findMimeType();
}

function drawContain(source: HTMLCanvasElement, target: HTMLCanvasElement) {
  const context = target.getContext('2d');
  if (!context) throw new Error('Could not initialize the video export canvas.');

  context.fillStyle = '#050505';
  context.fillRect(0, 0, target.width, target.height);

  const scale = Math.min(target.width / source.width, target.height / source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  const x = (target.width - width) / 2;
  const y = (target.height - height) / 2;

  context.drawImage(source, x, y, width, height);
}

/** Records a live canvas while preserving its aspect ratio in a 1080p frame. */
export function recordCanvas(
  sourceCanvas: HTMLCanvasElement,
  seconds = SECONDS,
): Promise<RecordResult> {
  return new Promise((resolve) => {
    const mimeType = findMimeType();
    if (!canRecordWebM() || !mimeType) {
      resolve({
        ok: false,
        reason: 'This browser cannot record WebM video. Please use a supported desktop browser or save the PNG image instead.',
      });
      return;
    }

    if (!sourceCanvas.width || !sourceCanvas.height) {
      resolve({ ok: false, reason: 'The portrait is not ready to export yet.' });
      return;
    }

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = WIDTH;
    exportCanvas.height = HEIGHT;

    let stream: MediaStream | null = null;
    let recorder: MediaRecorder | null = null;
    let animationFrame = 0;
    let timeoutId = 0;
    let settled = false;
    const chunks: Blob[] = [];

    const cleanup = () => {
      cancelAnimationFrame(animationFrame);
      window.clearTimeout(timeoutId);
      stream?.getTracks().forEach((track) => track.stop());
      stream = null;
    };

    const finish = (result: RecordResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    try {
      drawContain(sourceCanvas, exportCanvas);
      const context = exportCanvas.getContext('2d');
      if (!context) throw new Error('Could not initialize the video export canvas.');

      const renderExportFrame = () => {
        drawContain(sourceCanvas, exportCanvas);
        animationFrame = requestAnimationFrame(renderExportFrame);
      };

      stream = exportCanvas.captureStream(FPS);
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: BITRATE,
      });

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };

      recorder.onerror = () => {
        finish({ ok: false, reason: 'Video recording failed. Please try again or save the PNG image.' });
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        if (!blob.size) {
          finish({ ok: false, reason: 'The browser produced an empty video. Please try again or save the PNG image.' });
          return;
        }
        finish({
          ok: true,
          blob,
          width: WIDTH,
          height: HEIGHT,
          fps: FPS,
          seconds,
        });
      };

      renderExportFrame();
      recorder.start(250);
      timeoutId = window.setTimeout(() => {
        if (recorder && recorder.state !== 'inactive') {
          try {
            recorder.requestData();
            recorder.stop();
          } catch {
            finish({ ok: false, reason: 'Could not finish video recording. Please try again.' });
          }
        }
      }, Math.max(1, seconds) * 1000);
    } catch (error) {
      finish({
        ok: false,
        reason: error instanceof Error ? error.message : 'Could not start video recording.',
      });
    }
  });
}

export const RECORD_TARGET = { WIDTH, HEIGHT, FPS, SECONDS };
