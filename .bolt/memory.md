# Project memory

## Product intent & audience

- Personal year-end gift website for someone the user met in May 2026 via an arranged-marriage introduction; talking stage — warm and appreciative, not overtly romantic or presumptuous.
- Core: living animated ASCII portrait. Flow: welcome → typed personal message → her portrait.
- **Default-photo-only:** her photo is baked into the project at `public/portrait.jpg` and renders automatically. Upload screen and "Use your photo" button removed; no photo prop passed.
- Reference implementation: `github.com/pranjal-samaiya/animated-ASCII-portrait` (fork of work by @aiwithaarzoo), MIT licensed — attribution preserved in engine header.

## Brand personality & voice

- Thoughtful digital gift; editorial, cinematic, understated warmth.
- Avoid: romantic assumptions, cartoonish motion, generic AI-landing/dashboard look, excessive buttons or bright gradients.

## Visual design & UX direction

- Deep black background (#050505); champagne gold, warm white, subtle cyan accents; elegant serif for emotional copy, modern sans-serif for UI.
- Subtle glowing particle backgrounds, smooth scene transitions, minimal unobtrusive controls.
- Scene-based single-page flow with shared ambient particle canvas and small reusable UI atoms.

## Decisions, constraints & rationale

- Vite + React (JSX, Tailwind, lucide-react icons, `@/` alias per `.bolt/prompt`; no extra UI/icon packages).
- Reference engine ported faithfully as a TypeScript class: character-grid sampling, backdrop flood-fill, hair strands via face-oval detection with per-strand wind params and 4×4 supersampled flyaways, camera pull-back reveal with character scramble, sine breathing, blinking with pupil tracking, cursor spotlight, water/click ripples, shimmer, bloom, grain, vignette — per-character canvas rendering via requestAnimationFrame; no CSS-transform fakes.
- **Eye/chin calibration hard-coded** for the exact `portrait.jpg` so blinking and eye tracking work instantly on load with no manual setup. Manual calibration button and keyboard shortcuts (C/D/T/S/R) retained as override. Calibration storage key versioned so older saved coordinates cannot override defaults.
- **Mobile tuning (viewport-based):** larger ASCII characters on phones (fewer animated cells, smoother), taller portrait crop so her face fills more of the screen, lower canvas pixel-density cap on small screens, ambient particles reduced from 90 → 34 on phones (55 on medium); desktop unchanged. Re-derive calibration if photo changes.
- Photo loads from `/portrait.jpg`; no upload UI, no `photo` prop. All processing client-side; nothing sent to any backend.
- Palettes: original colour, monochrome, cyan, champagne. Controls: pause/resume, replay, fullscreen, palette switch.
- Downloads: high-res PNG export; WebM recording ~8s @30fps via MediaRecorder with PNG fallback + compatibility message.
- Honors `prefers-reduced-motion`. Animation quality prioritized over component purity when porting the engine.

## Open questions & assumptions

- Remaining roadmap: closing touch — soft "Happy New Year" line or subtle glow after reveal, so the piece ends rather than looping endlessly.
- Mobile tuning implemented but not yet verified on a real device (smoothness, face framing).
- Hard-coded calibration not yet visually verified with a live preview pass against the real image.
- WebM support varies by browser/Safari — fallback path exists but untested.
- Photo depicts a real person — confirm user is comfortable embedding it.