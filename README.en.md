# SCRAPSHIFT 6.0 combat preview

Open **SCRAPSHIFT.html** in a desktop browser with hardware acceleration, then use **EN** in the upper right. The single file contains the engine, artwork, fonts, sound logic, physics, and third-party notices. No account or network connection is required. Use a desktop browser window if an embedded view restricts mouse capture.

[First sortie](comparisons/drive/first-sortie.webm) · [Before and after](comparisons/drive/index.html) · [Performance data](comparisons/drive/webgl-performance.json)

Choose **First sortie** for the guided encounter. Dash to the marker, shoot R-13, then use your backup pulse gun on the marked shoulder. Mount the dropped railgun with E, hold fire on the torso, then extract at the blue ring. Your first win grants a unique recovery record. Adjust bindings, camera distance, field of view and handling in Settings. The classic movement option is offline only. Esc opens local run export.

## Build your first mech

Open the workshop and pick one of three saved builds. Select an arm, pack, or chassis, then a part. Five options for each arm, two packs and two chassis give you 100 equipment combinations. A missile pod replaces the jet pack, disabling jet dashes. Check the mass and speed readouts before deploying.

Pick a helmet, shoulder profile and number. Start with one of eight paint schemes, edit the main, trim and light colors independently, and switch between worn and factory finishes. Drag to rotate, scroll to zoom. The current build applies to deployment and respawn. In the test range, **G** toggles target motion, **T** resets the range and **B** returns to the workshop. Training does not award loot or change your record.

## Steal a railgun

Aim at the enemy's gun arm and shoot until it falls off. Approach and use **E** to mount on the right or **C** on the left. Legs and packs go to the compatible socket. Each newly recovered field part gets a serial number and provenance in the workshop, even if you lose the match. Mount it there to bring it into your next match. Repeatedly picking up the same item does not create copies. Stock parts are freely available. Recovered parts carry their original colors and have the same combat stats as stock equivalents.

| Action | Control |
| --- | --- |
| Move, look | WASD, mouse |
| Right arm, left arm | Left click, right click |
| Precision aim | Hold left Ctrl or middle mouse |
| Dash, jump, boost | Shift, Space, hold Space |
| Pack ability, ram, vent | Q, F, R |
| Fit right, fit left | E, C |
| Swap shoulder, take core | X, V |
| Scoreboard, pause | Hold Tab, Esc |

In Core Run, return the gold core to your blue base three times to win. At the docks, prime the core in the yellow zone, take it with V and charge at either side relay before returning. An interception halves the charge. Overtime skips the relay. Your jets switch off while carrying it. Choose from four maps and five modes in the deployment menu. Single-player matches run locally with five AI pilots.

## Multiplayer

Use protocol 6 on all devices. Run `node server.cjs` in the extracted server bundle, or double-click Start-Server.cmd on Windows. Open [the game](http://127.0.0.1:5180/) and choose **EN → Multiplayer → Create private room → Copy invite**. Friends on the same network can open the invite directly. Choose a vacant AI slot to switch teams. Four competitive modes support up to six pilots. The boss hunt supports three co-op pilots. AI fills empty seats and takes over on disconnect. Seats are held for 18 seconds for reconnects. Esc opens a menu while the match continues. See [hosting](SERVER.md) for internet play. This release does not include public hosting.

From source, run `npm ci`, `npm run release`, then `npm start`. Run `npm run test:online` with the server running for multi-client checks.

## Protect your collection

Export a JSON file from the workshop Profile tab before moving to another device, browser profile or website, or clearing local data. Importing replaces your progress and settings after confirmation. Old collections migrate as one item per known type. If another window has saved newer progress, the older window stops writing. Export your current work before reloading. If browser storage is blocked, export before closing the game. There is no cloud backup.

## Build and test

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev`. Use `npm test` for simulations and geometry, `npm run build` for the static website, and `npm run offline` to regenerate the standalone HTML. Serve the contents of `dist` at the web root and keep the third-party notices. WebGL 2 is the default. The optional WebGPU path needs a compatible secure browser context.

For browser regression tests, install Playwright Chromium or set `CHROME_PATH` to the Chromium executable. Run `npm run test:release` after both builds. Add `-- --gpu --performance` for both rendering paths and the full frame-time samples. Tests use isolated browser profiles and replace some evidence files in `comparisons`. Results on the reference PC do not predict performance on every device.
