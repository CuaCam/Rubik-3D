# Rubik 3D — project instructions

## Project
Browser/mobile Rubik simulator for 2x2–5x5. Stack: Vite, TypeScript, Three.js, Capacitor.
The Git repository root contains the app in `rubik-mobile/`. Run npm commands from that inner app directory.

## Commands
```bash
cd rubik-mobile
npm install
npm run dev -- --host
npm test
npm run build
```
Run the relevant test(s) and `npm run build` after code changes. Do not claim a check passed unless you ran it or the user supplied its output.

## Architecture map
- `rubik-mobile/src/core/`: puzzle abstraction/registry and shared state/history.
- `rubik-mobile/src/puzzles/`: per-puzzle logic.
- `rubik-mobile/src/view/`: 3D rendering and gestures.
- `rubik-mobile/src/solver/`: solver integration and Web Worker.
- `rubik-mobile/src/ui/`: user interface.
Treat this as a map, not a guarantee: inspect the relevant implementation before editing.

## Engineering rules
- Make the smallest change that solves the requested problem. Avoid broad refactors and unrelated formatting.
- Preserve existing behavior across desktop mouse, mobile touch, and supported puzzle sizes (2x2–5x5).
- Keep puzzle rules/state separate from rendering, input handling, and UI.
- Treat the puzzle model as the authority for logical state; do not create a second conflicting state in the UI or renderer.
- Solver work must remain non-blocking; preserve the Web Worker boundary unless there is a clear reason and an explicit explanation.
- Follow existing move notation, coordinate/orientation conventions, and TypeScript types. Verify these in code; do not guess.
- Before changing a shared abstraction, inspect its implementations and callers.
- Do not add dependencies unless necessary. Explain the benefit and cost first.
- Do not manually edit generated files or `node_modules/`. Do not edit `package-lock.json` unless dependency changes require it; use npm to update it.
- Never run destructive Git commands (`reset --hard`, `clean -fd`, broad `restore`) or overwrite user changes without explicit approval.
- Never run `npm audit fix --force` or downgrade a solver dependency as an automatic security fix. Explain breaking changes and inspect the dependency path first.
- Do not read or dump the whole repository by default. Start with the exact files related to the task; avoid `node_modules/`, `dist/`, `.git/`, generated bundles, and lockfiles unless the task requires them.
- Do not expose, copy, or modify secrets, tokens, credentials, or `.env` values.

## Workflow
1. Restate the requested behavior briefly and identify the likely files.
2. Inspect only those files and their direct callers/tests.
3. Make a focused patch; preserve unrelated user changes.
4. Run the narrowest relevant test, then `npm run build` when practical.
5. Report changed files, checks run, results, and any remaining risks.
6. If requirements are ambiguous, ask one specific question instead of guessing.

## Response style
Be concise. Prefer a short plan and exact file paths. Explain non-obvious changes in plain language. Do not repeat the project overview unless it is needed for the task.
