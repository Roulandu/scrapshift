# SCRAPSHIFT 6.0 combat preview 4

[Engineering and verification guide (Chinese)](00-项目文档/00-文档导航.md)

Open **SCRAPSHIFT.html** in a desktop browser with hardware acceleration, then use **EN** in the upper right. The single file contains the engine, artwork, fonts, sound logic, physics, and third-party notices. No account or network connection is required. Use a desktop browser window if an embedded view restricts mouse capture.

[Crossfire drill](comparisons/guard/crossfire.webm) · [Paired results](comparisons/guard/index.html) · [Last Delivery](comparisons/return/last-run.webm) · [First sortie](comparisons/return/first-sortie.webm) · [Paired matches](comparisons/return/index.html) · [Performance data](comparisons/guard/webgl-performance.json)

Choose **First sortie** for the guided encounter. Dash to the marker, shoot R-13, then use your backup pulse gun on the marked shoulder. Mount the dropped railgun with E, hold fire on the torso, then extract at the blue ring. Your first win grants a unique recovery record. Adjust bindings, camera distance, field of view and handling in Settings. The classic movement option is offline only. Esc opens local run export.

## Crossfire evade

In the workshop test range, press G twice. Two guns mark your position, then fire railguns. Hold A or D and tap Shift when the blue prompt appears. Press T to reset. The live drill uses your own loadout.

In Shipyard Core Run, hits from two opponents within 0.75 seconds open a 1.15-second evade window for non-carriers. Tap Dash (controller LS) to use it, even if your jets are lost or cooling down. The move costs no energy, can take damage and has a six-second cooldown. Grabbing the core cancels it.

## Last Delivery

Choose **First sortie** or **Replay sortie** and open **02 · Last Delivery · Duel**. Start tied 2–2 with your own loadout against a live AI carrier. East has a shotgun cache, west a blade. Aim at the pack with Ctrl, shoot it off and press V nearby to steal the core. Finish charging at either blue relay and return home within 90 seconds. You can retry or switch lanes. This drill gives no persistent trophies or match credit.

Press X while aiming to pivot around the point under the crosshair. Keep tracking moving targets manually. Close cover takes priority over the pivot. A forward deployment turns you toward the carrier. Firing, swinging a blade or ramming cancels forward protection.

## Intercept a delivery

On the shipyard, shoot the carrier’s pack off to dislodge the core. Its former carrier cannot interact for 1.25 seconds. When the deployment prompt appears, hold Jump (Space or controller A) through respawn to use the marked flank. Release to deploy at the rear. Each team gets one shared intercept per point plus two for each point behind. The trailing team can intercept during charging. The server checks safety again before spending a deployment. Scoring repairs both teams and replaces missing parts. Surviving pilots keep fitted salvage.

The new controls buffer taps for the last 100 ms of dash, ram, pack and single-shot weapon cooldowns. A pickup tap can follow the same object into reach for up to 125 ms. Small stick movements give finer aim.

## Build your first mech

Open the workshop and pick one of three saved builds. Select an arm, pack, or chassis, then a part. Five options for each arm, two packs and two chassis give you 100 equipment combinations. A missile pod replaces the jet pack, disabling jet dashes. Check the mass and speed readouts before deploying.

Pick a helmet, shoulder profile and number. Start with one of eight paint schemes, edit the main, trim and light colors independently, and switch between worn and factory finishes. Drag to rotate, scroll to zoom. The current build applies to deployment and respawn. In the test range, **G** cycles through stationary, moving and crossfire drills, **T** resets the range and **B** returns to the workshop. Training does not award loot or change your record.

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

In Core Run, return the gold core to your blue base three times to win. At the docks, prime the core in the yellow zone, take it with V and charge at either side relay before returning. Stealing keeps 50% of existing charge, 70% when one point behind and 90% when two points behind. Overtime skips the relay. Your jets switch off while carrying it. Choose from four maps and five modes in the deployment menu. Single-player matches run locally with five AI pilots.

## Multiplayer

Use protocol 9 on all devices. Run `node server.cjs` in the extracted server bundle, or double-click Start-Server.cmd on Windows. Open [the game](http://127.0.0.1:5180/) and choose **EN → Multiplayer → Create private room → Copy invite**. Friends on the same network can open the invite directly. Choose a vacant AI slot to switch teams. Four competitive modes support up to six pilots. The boss hunt supports three co-op pilots. AI fills empty seats and takes over on disconnect. Seats are held for 18 seconds for reconnects. Esc opens a menu while the match continues. See [hosting](SERVER.md) for internet play. This release does not include public hosting.

From source, run `npm ci`, `npm run release`, then `npm start`. Run `npm run test:online` with the server running for multi-client checks.

## Protect your collection

Export a JSON file from the workshop Profile tab before moving to another device, browser profile or website, or clearing local data. Importing replaces your progress and settings after confirmation. Old collections migrate as one item per known type. If another window has saved newer progress, the older window stops writing. Export your current work before reloading. If browser storage is blocked, export before closing the game. There is no cloud backup.

## Build and test

Use Node.js 24 and npm. Run `npm ci`, then `npm run dev`. Use `npm test` for simulations and geometry, `npm run build` for the static website, and `npm run offline` to regenerate the standalone HTML. Serve the contents of `dist` at the web root and keep the third-party notices. WebGL 2 is the default. The optional WebGPU path needs a compatible secure browser context.

For browser regression tests, install Playwright Chromium or set `CHROME_PATH` to the Chromium executable. Run `npm run test:release` after both builds. Add `-- --gpu --performance` for both rendering paths and the full frame-time samples. Tests use isolated browser profiles and replace some evidence files in `comparisons`. Results on the reference PC do not predict performance on every device.
