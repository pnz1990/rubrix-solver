# Rubrix

[Open Rubrix](https://pnz1990.github.io/rubrix-solver/) to solve a 2×2 or 3×3 cube from video. For offline use, save the [standalone HTML file](https://pnz1990.github.io/rubrix-solver/Rubrix.html) and open it in a modern desktop browser. Everything needed for a solve is embedded. Use **Try demo** for a practice walkthrough.

## Upload and solve

Choose **Upload video** or drop a recording onto the page. Rubrix checks both cube sizes, reconstructs the stickers, validates the cube and opens the first move automatically. If the recording is unclear, you can try another video or choose to adjust the scan manually.

### iPhone video

Choose **Upload video** and select the original MOV or MP4 from Photos. The scanner reads the video track locally, applies its display rotation, and can fall back to inline browser playback. H.264 and HEVC decoding depend on browser and device support. If the file is still in iCloud, open it in Photos and wait for the download to finish before selecting it again.

## Film a 2×2 cube

Use a cube with white opposite yellow, green opposite blue, and red opposite orange. Start in any orientation and keep all layers fixed while filming. At the first move, match the **Top** and **Front** patterns shown beneath the 3D cube.

### Tabletop video

Angle the camera down so the entire front and top are visible together. Turn the whole cube a quarter turn at a time to show all four sides, then tip it away to reveal the bottom. Pause after each turn with your fingers clear of the stickers. Dark borders between stickers help separate the two faces.

Two or three faces can be visible at once. Rubrix matches the shared sticker patterns between views across the 24 possible cube orientations. You can change direction or tilt the cube midway through the recording. Keep one face in common across successive views so the scanner can follow the rotation.

### One face at a time

For a 2×2 held in your hand, Rubrix can match separate views by checking which stickers can form real corners. Some scrambles have several valid arrangements. For the best results, follow this order. Show the front, right, back and left faces with the same side on top. Return to the front and tilt the top toward the camera. Return to the front again and tilt the bottom toward the camera. Hold each view for about two seconds.

## Film a standard 3×3 cube

The centers identify 3×3 faces, so views can come in any order. For a reliable recording, try these steps.

1. Hold green toward you with white on top. Use diffuse light. Keep the cube large in the frame.
2. Hold each face still for about two seconds. Show green, red, blue and orange with the white edge up. Rotate the whole cube between views without turning individual layers.
3. Show white with the blue edge up and yellow with the green edge up.

## Solve and replay

For 3×3, keep white on top and green toward you. Clockwise and counterclockwise are relative to looking directly at the named face. The 3D animation shows how to turn it. Enable **Follow face** to see each active face head-on. Use the arrow keys to step, click a specific move to jump to its start, or press Play. Restart restores the original scramble.

**Why this turn?** follows a corner or edge marked with a dot. A corner has three colors and an edge has two. They move together. Tap **Where will the dot go?** to try a turn in your head. You can get a hint or see the answer without moving the cube. The notes explain the computed solution, which can take a different route from a beginner layer-by-layer method.

History stores the starting colors, moves and progress in browser local storage. Completed and unfinished solves are resumable. No recordings are saved. Storage may be temporary in private tabs or scoped to the exact path of the file.

## Development

Use Node 22.12+ and run `npm ci` once. The scripts compile AssemblyScript before running the app or tests.

- `npm start` starts Vite and opens the browser.
- `npm run build` produces the static site in `dist/` and a portable `Rubrix.html` in this folder.
- `npm test` checks inverses, impossible states, orientation recovery, 150 2×2 and 100 3×3 scrambles, and generated views with camera roll, shadows, partially hidden stickers and oblique faces.
- `npm run test:browser` exercises the standalone file and generated videos of both sizes in Playwright with Chromium installed.
- `npm run test:recordings` uploads the seven real MP4s through mobile WebKit. It checks the detected size, every sticker up to whole-cube rotation, and the final result of the moves. Run with `BROWSER=chromium` to test Chromium.
- `node tests/iphone.js` checks portrait H.264 and 10-bit HEVC QuickTime fixtures on mobile WebKit after a build. Install the browser with `npx playwright install --with-deps webkit`.

Three.js uses WebGPU when available, then WebGL 2, then software projection. The WebAssembly worker generates pruning tables locally and uses a two-phase search for 3×3. For 2×2 it fixes one corner as a reference and searches top, right and front turns in increasing move count. Solutions are verified against the sticker model before playback. The 3×3 solver does not optimize for fewest moves.

## Video recognition

Rubrix searches each sampled frame for sticker grids at different positions, angles and exposures. It compares shared edges between grids and combines repeated observations across the recording. When the default colors fail, it can estimate red, orange and yellow hues or compensate for tinted light using bright stickers from the clip. A single sticker error can be corrected when the color counts and cube rules identify a unique legal correction for that reading.

Even a legal reconstruction can be wrong if a recording is ambiguous. Keep the cube in view, pause briefly after turns, and avoid glare or covering stickers. The scanner assumes a standard color scheme and a fixed scramble throughout the video.

## GitHub Pages

[GitHub Actions](https://github.com/pnz1990/rubrix-solver/actions/workflows/pages.yml) tests changes to `main` and pull requests. After the tests pass on `main`, the workflow deploys `dist/` to GitHub Pages. To check the live deployment with Chromium installed, run `RUBRIX_URL=https://pnz1990.github.io/rubrix-solver/ node tests/browser.js`.
