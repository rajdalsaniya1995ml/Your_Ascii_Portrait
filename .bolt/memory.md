# Project memory

## Product intent & audience

- Personal year-end gift website for someone the user met in May 2026 via an arranged-marriage introduction; talking stage — warm and appreciative, not overtly romantic or presumptuous.
- Core: living animated ASCII portrait. Flow: welcome → typed personal message (key line: "Best person I met in 2026") → her portrait.
- **Default-photo-only:** her photo is baked into the project at `public/portrait.jpg` and renders automatically. No upload screen or photo prop.
- Reference implementation: `github.com/pranjal-samaiya/animated-ASCII-portrait` (fork of work by @aiwithaarzoo), MIT licensed — attribution preserved in engine header.

## Brand personality & voice

- Thoughtful digital gift; editorial, cinematic, understated warmth.
- Avoid: romantic assumptions, cartoonish motion, generic AI-landing/dashboard look, excessive buttons or bright gradients.
- User wants the personal message to feel unmistakably noticed by her — key copy may be scaled up when emotional weight matters.

## Visual design & UX direction

- Deep black background (#050505); champagne gold, warm white, subtle cyan accents; elegant serif for emotional copy, modern sans-serif for UI.
- Subtle glowing particle backgrounds, smooth scene transitions, minimal unobtrusive controls.
- Scene-based single-page flow with shared ambient particle canvas and small reusable UI atoms.
- Mobile portrait clarity is a priority: face-centered crop, finer character grid, stronger facial contrast so she is clearly recognizable.
- **Message prominence:** "Best person I met in 2026" rendered large and bright — bigger/brighter on mobile with a subtle champagne glow for readability, and even more prominent in the desktop right-side layout, while keeping the elegant serif style.

## Decisions, constraints & rationale

- Vite + React (JSX, Tailwind, lucide-react icons, `@/` alias per `.bolt/prompt`; no extra UI/icon packages).
- Reference engine ported as a TypeScript class: character-grid sampling, backdrop flood-fill, hair strands, camera pull-back reveal with character scramble, sine breathing, blinking with pupil tracking, cursor spotlight, ripples, shimmer, bloom, grain, vignette — per-character canvas rendering via requestAnimationFrame.
- **Eye/chin calibration hard-coded** for the exact `portrait.jpg`; manual calibration button and keyboard shortcuts (C/D/T/S/R) retained as override; versioned calibration storage key.
- **Mobile tuning (viewport-based):** taller face-focused crop, reduced ambient particles (34 phones / 55 medium / 90 desktop), lower canvas pixel-density cap, larger characters on phones. Desktop unchanged.
- **Mobile clarity update (agreed plan):** closer face-centered mobile composition (keep some hair/shoulders for natural feel, face clear of top message and bottom controls); finer ASCII grid on phones with boosted contrast around eyes, brows, nose, lips, jawline; brighter eye-area characters; portrait restricted to letters U/R/V/I; reduce glow/noise over the face; respect notches, address-bar height changes, varied phone heights.
- Photo loads from `/portrait.jpg`; all processing client-side; nothing sent to any backend.
- Palettes: original colour, monochrome, cyan, champagne. Controls: pause/resume, replay, fullscreen, palette switch.
- Downloads: high-res PNG export; WebM recording ~8s @30fps via MediaRecorder with PNG fallback.
- Honors `prefers-reduced-motion`. Animation quality prioritized over component purity when porting the engine.

## Open questions & assumptions

- Remaining roadmap: closing touch — soft "Happy New Year" line or subtle glow after reveal, so the piece ends rather than looping endlessly.
- Mobile clarity improvements and tuning not yet verified on a real device (recognizability, smoothness, face framing).
- Hard-coded calibration not yet visually verified with a live preview pass against the real image.
- WebM support varies by browser/Safari — fallback path exists but untested.
- Photo depicts a real person — confirm user is comfortable embedding it.