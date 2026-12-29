# Uni+ 圓•宇宙 (`UniplusCircleProperties`) — Workspace Rules

Inherits Uni+ Interactive STEM Learning Engine V2.1 guardrails:

- All geometric plots (circles, chords, inscribed/central angles, cyclic quadrilaterals, tangents, right-angle marks) MUST maintain equal aspect ratio `sx === sy`.
- All mathematical computations derive from `src/circleEngine.js` (zero-DOM SSOT) using `PRECISION_POLICY` (full IEEE-754 precision internally; display formatting only at output).
- Support `zh-HK` and `en` seamlessly via `SessionStateStack`: language toggles preserve active station, sub-mode, dragged points, and sliders while updating `<html lang>`.
- Validate URL Deep Links strictly via explicit allowlist (`src/stateManager.js`) — NEVER use unvalidated `JSON.parse`.
- 100% offline self-hosted assets — zero external CDN URLs.
- **No Share / Embed UI & Brand/Code Protection (Rule 31)**: Do NOT add public Share / Embed buttons, modals, `<iframe>` copy generators, internal worksheet codes (`SM16`), third-party reference names (`MathVow`, `Facebook`), AI watermarks (`豆包`), or GitHub / repo / personal-owner / baseline links in shipped web files (`index.html`, `src/*.js`). Enforce zero leakage via `scripts/verify_content_regression.mjs`.
- Mobile (`< 768px`) MUST never overlay floating boxes on the plot; maintain `width: 100%` zero horizontal overflow, reserve `76px` bottom-right WhatsApp safe zone, and ≥ 68% clear canvas in Theatre Mode.
- Do NOT fabricate HKDSE past-paper years or question numbers — label practice items clearly as Uni+ HKDSE-style items.
