# Rubrix

[Open Rubrix](https://pnz1990.github.io/rubrix-solver/) to solve a 3×3 cube from video. For offline use, save the [standalone HTML file](https://pnz1990.github.io/rubrix-solver/Rubrix.html) and open it in a modern desktop browser. Everything needed for a solve is embedded. Use **Try demo** for a practice walkthrough. For camera access, grant permission when prompted. If local files cannot access your camera, run `npm start` and open the localhost URL.

## Film a standard 3×3 cube

1. Hold green toward you with white on top. Use diffuse light. Keep one face square to the camera, near the center, and large enough to fill most of the shorter frame dimension.
2. Hold each face still for about two seconds. Show green, red, blue and orange with the white edge up. Rotate the whole cube between views without turning individual layers.
3. Show white with the blue edge up and yellow with the green edge up.
4. Upload the clip or use the camera to capture each face individually. Video support depends on the browser's codecs. If scanning misses a face, select it, scrub to a clear frame, drag the four grid corners into place and save it. Check all six previews before proceeding.
5. Review the stickers. Choose a swatch and tap any incorrect sticker. The standard center colors are fixed. If entering by hand, open **Filming guide → Enter colors**.

## Solve and replay

Keep white on top and green toward you. Clockwise and counterclockwise are relative to looking directly at the named face. The 3D animation shows how to turn it. Enable **Follow face** to see each active face head-on. Use the arrow keys to step, click a specific move to jump to its start, or press Play. Restart restores the original scramble.

History stores the starting colors, moves and progress in browser local storage. Completed and unfinished solves are resumable. No recordings are saved. Storage may be temporary in private tabs or scoped to the exact path of the file.

## Development

Use Node 22.12+ and run `npm ci` once. The scripts compile AssemblyScript before running the app or tests.

- `npm start` starts Vite and opens the browser.
- `npm run build` produces the static site in `dist/` and a portable `Rubrix.html` in this folder.
- `npm test` checks inverses, impossible states, orientation recovery, 100 scrambles, and off-center noisy frame samples.
- `npm run test:browser` exercises the standalone file and a generated WebM in Playwright with Chromium installed.

Three.js uses WebGPU when available, then WebGL 2, then software projection. The WebAssembly worker generates pruning tables locally and performs a two-phase search. Solutions are verified against the sticker model before playback. The solver does not optimize for fewest moves. Frame detection uses regular grid contrast and color matching, so motion blur, tinted light, glare, fingers and nonstandard color layouts can affect recognition.

## GitHub Pages

[GitHub Actions](https://github.com/pnz1990/rubrix-solver/actions/workflows/pages.yml) tests changes to `main` and pull requests. After the tests pass on `main`, the workflow deploys `dist/` to GitHub Pages. To check the live deployment with Chromium installed, run `RUBRIX_URL=https://pnz1990.github.io/rubrix-solver/ node tests/browser.js`.
