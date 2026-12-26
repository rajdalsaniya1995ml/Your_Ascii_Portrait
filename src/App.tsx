import { useState } from 'react';
import Welcome from './components/Welcome';
import Message from './components/Message';
import PortraitView from './components/PortraitView';
import EndNote from './components/EndNote';
import { PortraitSettings } from './lib/asciiTypes';

const CALIBRATION_KEY = 'your-ascii-portrait:calibration:v1';

function loadPortraitSettings(): PortraitSettings {
  const defaults: PortraitSettings = {
    face: { x: 0.5, y: 0.42, w: 0.18, h: 0.28 },
    wind: { x: 1, y: -0.2 },
  };

  try {
    const saved = localStorage.getItem(CALIBRATION_KEY);
    if (!saved) return defaults;
    const parsed = JSON.parse(saved) as Partial<PortraitSettings>;
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

type Scene = 'welcome' | 'message' | 'portrait' | 'end';

/**
 * Flow: welcome -> message -> her living ASCII portrait.
 * Her photo lives at /portrait.jpg (add or replace it in the project's public
 * folder / repo root when deploying) and is drawn straight onto the canvas.
 */
export default function App() {
  const [scene, setScene] = useState<Scene>('welcome');
  // Keep a successful eye/face calibration across reloads on this device.
  const [settings] = useState<PortraitSettings>(loadPortraitSettings);

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink">
      {scene === 'welcome' && <Welcome onOpen={() => setScene('message')} />}
      {scene === 'message' && <Message onContinue={() => setScene('portrait')} />}
      {scene === 'portrait' && <PortraitView initialSettings={settings} onFinish={() => setScene('end')} />}
      {scene === 'end' && <EndNote onReplay={() => setScene('portrait')} />}
    </div>
  );
}
