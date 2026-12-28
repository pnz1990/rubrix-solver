# Rubrix

[Open Rubrix](https://pnz1990.github.io/rubrix-solver/) to solve a 2×2 or 3×3 cube from video. For offline use, save the [standalone HTML file](https://pnz1990.github.io/rubrix-solver/Rubrix.html) and open it in a modern desktop browser. Everything needed for a solve is embedded. Use **Try demo** for a practice walkthrough. For camera access, grant permission when prompted. If local files cannot access your camera, run `npm start` and open the localhost URL.

## iPhone video

Choose **Upload video** and select the original MOV or MP4 from Photos. The scanner reads the video track locally, applies its display rotation, and can fall back to inline browser playback. H.264 and HEVC decoding depend on browser and device support. If the file is still in iCloud, open it in Photos and wait for the download to finish before selecting it again. **Use camera** captures each side directly.

## Film a 2×2 cube

Select **2×2** before uploading a video or using the camera. Use a cube with white opposite yellow, green opposite blue, and red opposite orange. A 2×2 has no fixed centers. Start in any orientation and keep all layers fixed while filming.

1. Show the front, right, back, then left face, turning the whole cube left a quarter turn each time. Keep the same face on top. Hold each view steady for about two seconds.
2. Return to your starting view, then tilt the top toward the camera. Return to the starting view again and tilt the bottom toward the camera.
3. Check the four stickers on each face. Use the timeline and corner handles to adjust a frame, or correct the colors by hand. Each color appears four times.
4. When solving, match the top and front patterns shown below the 3D cube. The small grid beside each instruction shows the face just before the turn.

### Tabletop video

For a 2×2 on a table, angle the camera down so you can see the entire front and top together. Keep the same top while turning the whole cube through all four sides. Return to the starting position and tip it away so the original front is on top and the bottom faces the camera. Pause and move your fingers away at each stop. Dark borders between stickers help separate the two faces. The scanner checks that the observed corners form a legal 2×2 before switching to this view automatically.

## Film a standard 3×3 cube

1. Hold green toward you with white on top. Use diffuse light. Keep one face square to the camera, near the center, and large enough to fill most of the shorter frame dimension.
2. Hold each face still for about two seconds. Show green, red, blue and orange with the white edge up. Rotate the whole cube between views without turning individual layers.
3. Show white with the blue edge up and yellow with the green edge up.
4. Upload the clip or use the camera to capture each face individually. Video support depends on the browser's codecs. If scanning misses a face, select it, scrub to a clear frame, drag the four grid corners into place and save it. Check all six previews before proceeding.
5. Review the stickers. Choose a swatch and tap any incorrect sticker. The standard center colors are fixed. If entering by hand, open **Filming guide → Enter colors**.

## Solve and replay

For 3×3, keep white on top and green toward you. Clockwise and counterclockwise are relative to looking directly at the named face. The 3D animation shows how to turn it. Enable **Follow face** to see each active face head-on. Use the arrow keys to step, click a specific move to jump to its start, or press Play. Restart restores the original scramble.

History stores the starting colors, moves and progress in browser local storage. Completed and unfinished solves are resumable. No recordings are saved. Storage may be temporary in private tabs or scoped to the exact path of the file.

## Development

Use Node 22.12+ and run `npm ci` once. The scripts compile AssemblyScript before running the app or tests.

- `npm start` starts Vite and opens the browser.
- `npm run build` produces the static site in `dist/` and a portable `Rubrix.html` in this folder.
- `npm test` checks inverses, impossible states, orientation recovery, 150 2×2 and 100 3×3 scrambles, and off-center noisy frame samples.
- `npm run test:browser` exercises the standalone file and generated videos of both sizes in Playwright with Chromium installed.
- `node tests/iphone.js` checks portrait H.264 and 10-bit HEVC QuickTime fixtures on mobile WebKit after a build. Install the browser with `npx playwright install --with-deps webkit`.

Three.js uses WebGPU when available, then WebGL 2, then software projection. The WebAssembly worker generates pruning tables locally and uses a two-phase search for 3×3. For 2×2 it fixes one corner as a reference and searches top, right and front turns in increasing move count. Solutions are verified against the sticker model before playback. The 3×3 solver does not optimize for fewest moves. Frame detection uses regular grid contrast and color matching, so motion blur, tinted light, glare, fingers and nonstandard color layouts can affect recognition.

## GitHub Pages

[GitHub Actions](https://github.com/pnz1990/rubrix-solver/actions/workflows/pages.yml) tests changes to `main` and pull requests. After the tests pass on `main`, the workflow deploys `dist/` to GitHub Pages. To check the live deployment with Chromium installed, run `RUBRIX_URL=https://pnz1990.github.io/rubrix-solver/ node tests/browser.js`.
