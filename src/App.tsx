import { useState } from 'react';
import Welcome from './components/Welcome';
import Message from './components/Message';
import PortraitView from './components/PortraitView';
import { PortraitSettings } from './lib/asciiTypes';

type Scene = 'welcome' | 'message' | 'portrait';

/**
 * Flow: welcome -> message -> her living ASCII portrait.
 * Her photo lives at /portrait.jpg (add or replace it in the project's public
 * folder / repo root when deploying) and is drawn straight onto the canvas.
 */
export default function App() {
  const [scene, setScene] = useState<Scene>('welcome');
  const [settings] = useState<PortraitSettings>({
    // sensible defaults; "Calibrate eyes" fine-tunes blinking and eye-tracking
    face: { x: 0.5, y: 0.42, w: 0.18, h: 0.28 },
    wind: { x: 1, y: -0.2 },
  });

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink">
      {scene === 'welcome' && <Welcome onOpen={() => setScene('message')} />}
      {scene === 'message' && <Message onContinue={() => setScene('portrait')} />}
      {scene === 'portrait' && <PortraitView initialSettings={settings} />}
    </div>
  );
}
