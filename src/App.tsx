import { useState } from 'react';
import PortraitView from './components/PortraitView';
import { PortraitSettings } from './lib/asciiTypes';

const CALIBRATION_KEY = 'your-ascii-portrait:calibration:v2';

function loadPortraitSettings(): PortraitSettings {
  const defaults: PortraitSettings = {
    // Calibrated to public/portrait.jpg: screen-left eye, screen-right eye, and chin.
    eyes: [
      { x: 0.524, y: 0.303, w: 0.08, h: 0.026 },
      { x: 0.701, y: 0.342, w: 0.08, h: 0.026 },
    ],
    face: { x: 0.613, y: 0.368, w: 0.177, h: 0.152 },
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



/**
 * The app opens directly on the living ASCII portrait.
 * Her photo lives at /portrait.jpg (add or replace it in the project's public
 * folder / repo root when deploying) and is drawn straight onto the canvas.
 */
export default function App() {
  // Keep a successful eye/face calibration across reloads on this device.
  const [settings] = useState<PortraitSettings>(loadPortraitSettings);

  return (
    <div className="fixed inset-0 overflow-hidden bg-ink">
      <PortraitView initialSettings={settings} />
    </div>
  );
}
