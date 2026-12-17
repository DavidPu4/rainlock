# RAINLOCK

[**Play RAINLOCK**](https://davidpu4.github.io/rainlock/) · [Watch the 64-second demo](https://davidpu4.github.io/rainlock/demo/) · [Download the offline build](https://github.com/DavidPu4/rainlock/raw/refs/heads/main/docs/index.html)

A single-player, first-person survival game set in a rain-soaked Lower East Side. Recover a medical sample and hold the evacuation zone against the infected, or face the Warden in a standalone boss fight.

[![The Warden battle in RAINLOCK](docs/demo/poster.jpg)](https://davidpu4.github.io/rainlock/demo/)

## Play

Open the live game in Chrome or Edge, or save **docs/index.html** and open it locally with WebGL enabled. Choose **Start Run** for the evacuation mission or **Boss Fight** to face the Warden immediately with the minigun equipped. The file contains the game, artwork, fonts, sound generators and Three.js. Playing it requires no installer, build step or internet connection. If a mobile file preview blocks scripts, serve this HTML file as a static web page and open the page in the phone browser. Landscape gives you the widest view.

Use the top-right icons for audio and fullscreen. The latter appears when the browser allows fullscreen. The **Field manual** explains the controls. Choose Story, Survival or Nightmare before starting. Adaptive graphics adjusts resolution and reflections. Performance mode disables the mirror pass.

Rain, muzzle flashes and occasional simulated lightning appear throughout the game.

## Mission

1. Follow the amber diamond north and recover the medical sample at the pharmacy.
2. Return to the intersection and turn east to start the generator.
3. Cross west to the radio and call the convoy.
4. Stay inside the marked area for a total of 35 seconds and defeat the Warden. Leaving pauses the timer. Once both conditions are met, board the ambulance.

The field map on the pause screen marks you in cyan, your next objective in amber and the Warden in red. Use the interaction control at the ambulance. A run ends on extraction or death. Each game mode and difficulty tracks a separate best score in local browser storage when available. The game does not save a run in progress.

## The Warden

This towering infected has 3,200 HP on Story, 4,800 on Survival and 6,800 on Nightmare. Watch the arrow and distance beneath the health bar. When the Warden raises its fists, leave the red circle before the moving ring reaches the edge. At half health it speeds up and can lunge at the spot where you were standing. Release aim and sprint sideways to dodge. In Boss Fight, defeating the Warden ends the duel.

## Arsenal

All five weapons are available from the start. Use the number keys to switch directly, cycle with Q or the wheel, or tap the two arrows on a phone.

| Key | Weapon | Capacity | How to use it |
|---|---|---:|---|
| 1 | M9 pistol | 15 | Pick off isolated targets with precise headshots. |
| 2 | M12 shotgun | 6 | Fire nine pellets at close range. Aim to tighten the spread. |
| 3 | VX-4 assault rifle | 30 | Use the reflex sight and fire short bursts at range. |
| 4 | M134 minigun | 150 | Hold the trigger to spin up and fire. Aim first to spin the barrels without spending ammo. |
| 5 | ARC-9 railgun | 5 | Line up multiple enemies. The shot pierces infected and stops at solid cover. Wait for the coils to recharge between shots. |

## Controls

| Action | Desktop | Touch |
|---|---|---|
| Move and sprint | WASD and Shift | Drag the left side, farther to sprint |
| Turn and aim | Mouse or arrow keys | Drag right side |
| Fire | Left mouse button | Hold the large crosshair button |
| Aim down sights | Hold right mouse button | Tap ADS |
| Switch gun | Q, 1–5 or mouse wheel | Two arrows |
| Reload | R | Ammunition button |
| Close-range bash | V | Bash |
| Interact | E | Use near the objective |
| Heal | G | Cross button |
| Flashlight | F | Flashlight button |
| Jump | Space | Optional desktop movement |
| Pause and map | P, Tab or Escape | Pause button |

Move the mouse to look around without holding a button. Hold the right button to aim down sights and click the left button to fire. Adjust **Look sensitivity** in Settings. If the browser blocks mouse capture, move to the left or right edge of the game to keep turning. Move back toward the middle to stop the continuous turn.

Walk over gold cases to refill reserves for all five weapons. Green cases contain medkits. Headshots deal triple damage. A bash interrupts ordinary infected, but the Warden can finish a slam through a bash.

## Source and verification

The checked-in game in `docs/index.html` runs without a package manager. The build regenerates both this page and a local `RAINLOCK.html` file. To rebuild with Node.js 22 or newer, run `npm ci` and then `npm run build`. The optional command `node tools/serve.mjs` serves only the compiled game at http://127.0.0.1:4377/ on this computer.

The tests use Puppeteer, which is optional and separate from the game. Install it for development with `npm install --no-save puppeteer@25.16.0`. From the source directory run the following commands.

```sh
node tests/check.mjs full
node tests/check.mjs phone
node tests/mouselook.mjs
node tests/arsenal.mjs
node tests/touch.mjs
node tests/mission.mjs 0
node tests/mission.mjs 1
node tests/mission.mjs 2
```

The mission and arsenal tests drive a test-only in-memory bundle with deterministic input and precise aiming. They check route completion, the zone timer, boss attacks and dodges, weapon handling, piercing shots, death and restart. Touch tests emulate a phone in Chromium. No test hooks are compiled into the game.

The WebGL scene uses procedural geometry, skinning, generated surface maps and planar reflections. Web Audio builds the soundscape and effects. The title artwork is AI-generated. The Three.js MIT and Anton, Barlow Condensed, and IBM Plex Mono font license notices are embedded in the HTML file and reproduced in THIRD-PARTY.txt.

