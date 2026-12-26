# Project memory

## Product intent & audience

- Personal year-end gift website for someone the user met in May 2026 via an arranged-marriage introduction; talking stage — warm and appreciative, not overtly romantic or presumptuous.
- Core: living animated ASCII portrait. Flow: welcome → typed personal message → her portrait.
- **Default-photo-only:** her photo is baked into the project at `public/portrait.jpg` and renders automatically. Upload screen and "Use your photo" button have been removed entirely; no photo prop passed anymore.
- User will add the actual photo file directly via GitHub (repo root `public/portrait.jpg`, JPG/PNG/WEBP; must be named `portrait.jpg` or code repointed). Until then the portrait screen shows a graceful "photo not found" message with instructions.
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
- Manual calibration (click left eye → right eye → chin) plus an in-app "Calibrate eyes" button; keyboard shortcuts C/D/T/S/R preserved. User should calibrate once after adding her photo.
- Photo loads from `/portrait.jpg` (project root of deployed site); no upload UI, no `photo` prop.
- All processing client-side; nothing sent to any backend.
- Palettes: original colour, monochrome, cyan, champagne. Controls: pause/resume, replay, fullscreen, palette switch.
- Downloads: high-res PNG export (no UI elements); WebM recording ~8s @30fps via MediaRecorder, with automatic PNG fallback + compatibility message if unsupported.
- Honors `prefers-reduced-motion`.
- Animation quality prioritized over component purity when porting the engine.

## Open questions & assumptions

- Photo file not yet added on GitHub; waiting for user to push `public/portrait.jpg`. User advised photo is of a real person — ensure they're comfortable embedding it.
- Animation unverified with a real photo; needs preview pass and possible eye-calibration after photo lands.
- WebM support varies by browser/Safari — fallback path exists but untested.
- Grid density / performance tuning on mobile not yet validated.