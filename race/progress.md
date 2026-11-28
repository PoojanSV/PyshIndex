# STICKSHIFT — progress.md (read this first, update it last)

Browser 3D car game. Focus: real driving mechanics + gamepad. Plain `<script>` files (no modules/build) so
`index.html` runs by double-click; three.js is bundled as `three.min.js` (r149) so it works offline.
**Overall: ~70 %** (last updated: session 8)

## Spec from the user (do not change)
- Left stick = H-pattern shifter: top-left 1, bottom-left 2, up 3, down 4, top-right 5, bottom-right R, sideways = neutral. **Gear latches** (stick may return to centre).
- Right stick = steering · L2 = clutch · R2 = accelerator · R1 = brake · L1 = light dipper (**momentary**: hold = high beam, release = back to low)
- Clutch toggle: pressure-sensitive (analog L2 depth) vs simulated pedal (press = in, release = foot lifts slowly)
- 3D (not top-down), mini-map, day mode. "Real" physics, good graphics. Many sessions: this file is the only memory between them.

## Controls (current)
Pad: A engine on/off · B pause · Y chase/cockpit cam · X day/night · Back/Select clutch mode · Start reset. Menus: D-pad + A/B.
Keys: W/S/A/D (+ arrows, Space = brake), Shift clutch, **Z/X shift down/up one gear, F fullscreen**, 1-5/R/N gears, hold L high beam, V day/night, T clutch mode, C camera, **E engine on/off**, P reset, **Esc pause**.
Engine rules (user spec, session 4): stalling just kills the engine, **the gear is never touched** (no forced neutral); restart in any gear with E/A or the on-screen ENGINE switch (0.7 s starter).

## Progress
| Area | % | State |
|---|---|---|
| Input (pad + keyboard) | 88 | `input.js`. Stick -> 8 sectors w/ hysteresis, latching gear, momentary dipper, clutch mode toggle, menu nav queue (`S.nav`), digital-trigger fallback, deadzone + steering sensitivity from `Cfg`. **Untested on a real pad.** |
| Drivetrain (engine/clutch/gearbox) | 78 | Torque curve, inertia, slipping clutch w/ bite point, stall (gear stays), **ignition switch + starter** (`Car.toggleEngine`), rev limiter, engine braking, gear grind, idle controller. **5 cars** via `Car.setCar(spec)` (mass, torque, ratios, final drive, grip, off-road grip, redline). |
| Tyres / chassis | 55 | Bicycle model, longitudinal weight transfer, friction ellipse, wheelspin/lock-up, grass grip. |
| Track / world | 35 | One Catmull-Rom loop: ribbon road, kerbs, edge/centre lines, start line, reflective posts, instanced trees. |
| Graphics (3D) | 80 | Menu showroom orbit camera, per-car paint (7 colours) + body proportions + open-top roadster (`Render.setCar`). three.js. **Day/night (session 5, dusk added session 6): `k` 0..1 eased toward `S.day` (0 night / .5 dusk / 1 day; X / V / pad X cycle night->dusk->day; Settings has Night/Dusk/Day, live preview) over ~2 s, the sun rises / sets and the horizon glows orange mid-blend.** Gradient sky-dome shader with sun + moon, stars (night), clouds (day), two hill rings, hazy fog tinted to the horizon, **sun light with 2048 shadow map that follows the car (texel-snapped)**, baked sky env-map for car glass/paint/rims, varied tree colours + 2-tier pines, brighter grass. 2 spot-light headlights (low/high; dipper still flashes by day), **car model (session 6): raked glasshouse, pillars, roof slab, bumpers, grille, mirrors, exhausts; roof+pillars hidden in cockpit view, open-top roadster keeps only a windscreen**, **tyre smoke (grey on tarmac, tan dust on grass) + dust burst on tree hits: 220-sprite pool `smk` in render.js, emitted from `skid()` in main.js**, spinning/steering wheels, squat/dive/roll, brake lights, skid quads, chase + cockpit cams, crash camera shake. |
| HUD | 75 | Tach, speedo, live H-gate, pedals, wheel, warnings, **mini-map** (top-right, north-up outline, red car arrow, white start marker; `mini()` in `hud.js`), lap panel. |
| Lap timing | 65 | Start-line crossing + half-way checkpoint; current/last/best (`Lap` in `main.js`). **Best lap saved per car** (localStorage, `Rec` in `cfg.js`), shown in Best laps menu. |
| Audio | 62 | Synth engine tone + tyre squeal. **Gear shift clunk (+ soft click to neutral), gearbox grind, starter crank, fire, stall, kill**; master/engine/effects volumes + shift-sound toggle. All synth, **never heard by the author - tune by ear.** |
| Menus / cars / settings | 75 | `menu.js` + markup in `index.html`: main, pause (Esc / pad B), garage (5 cars, stat bars, paint), settings (audio, steering sensitivity, deadzone, clutch mode, engine at start, units km/h-mph, start camera/time of day), controls, best laps. Mouse + keyboard + pad. Settings persist (`Cfg`). |
| Touch + PC controls + fullscreen | 60 | **Session 8, `touch.js`** (+ `Input.T`/`Input.setGear`/`autoClutch()` in `input.js`, touch HUD layout in `hud.js`, CSS at the end of `index.html` style). On-screen controls appear on `pointer:coarse` devices (or after the first real touch) only while playing and no pad connected: left = steering strip (analog drag, springs back) + tappable H-shifter (N in the middle; green = actual gear, orange = requested); right = CLUTCH / BRAKE / GAS pedals (multi-touch); top-left = pause, camera, time of day, high beam (hold), restart, engine switch (the `#eng` element is moved there). **Touch clutch setting (`Cfg.tclutch`)**: Auto = a gear tap dips the clutch (0.5 s), engages the gear once it is down, and the clutch slips for launches (`autoClutch()` uses wheel-locked rpm < 1800, throttle, brake); Manual = player holds CLUTCH (tap with no clutch grinds, like a real car). Layout unit `--u` = 1% of min(h, w/1.55). Portrait phones get a "rotate" overlay. **Fullscreen**: `Touch.enter()` fires on the first keydown / pointerup / touchend / click (browsers refuse it from pointerdown on touch), once per session, `Cfg.fs` setting + F key + Settings button; tries Keyboard Lock for Esc and landscape orientation lock. iPhone Safari has no Fullscreen API: use Share > Add to Home Screen (meta tags are in). Tested in headless Chromium with CDP touch events (launch, shift, pause, portrait, fullscreen); **not tested on a real phone/tablet.** |
| Multiplayer (demo) | 40 | **Session 7, `net.js`**: serverless 1-vs-1 over WebRTC. Menu > Multiplayer: host makes a code (JSON [type,sdp] -> deflate-raw -> base64url, `S1z.…`, ~560 chars), guest pastes it + sends a reply code back (or opens `index.html#join=<code>` if the game is hosted over http), host pastes the reply. Two negotiated data channels: `ctl` reliable (hello/start/fin), `st` unordered (car state 30 Hz). Each player simulates only their own car; the opponent is a smoothed ghost (`Render.ghost`, 2nd car from `mk()`, own headlights), name tag + distance, blue mini-map dot. Race: 3 laps, 3 s countdown on a 2-slot grid (revs/gears work, car held), position from `Track.prog`, first to finish wins, a race can't be paused (car coasts under the menu). STUN = Google public (handshake only). **Tested headless with two browser contexts only; not tested over the internet / across NATs, no car-car collisions, no rematch/lobby chat, 2 players max.** |
| Collisions / modes | 25 | **Tree collisions (session 5)**: `Track.trees` (shared layout) -> grid in `physics.js` `collide()`. Car = 3 circles, trunks r = .4*scale, impulse response (restitution .25) + yaw kick, push-out, `hit` event -> thud sound, camera shake, HUD `IMPACT`. A hard stop can stall the engine (realistic). No barriers/posts/cones collision yet, no damage, no modes. |
| Tuning + real-device testing | 25 | Session 5: loaded in headless Chromium (Playwright, swiftshader) - **no console errors**, menus/settings/HUD render, day/night/crash screenshots checked, node physics tests for collisions. **Still no real pad, no real audio, no real GPU frame rate.** Car balance untuned (Muscle V8 wheelspins a lot: 0-100 ~8 s). |

## Files
- `mk()` in render.js builds one car (player = `PL`, opponent = `GH`); `Render.setGhost/ghost/toScreen` are the multiplayer hooks. Game flow for races: `Game.startRace(slot)` / `Game.cd` countdown / `race(t)` in main.js.
- `render.js` also owns the whole sky / time-of-day system (`applyTime()`, `PAL` palette table, `sunFollow()`); to add dusk/dawn or weather, extend `PAL` + `applyTime()`.
- `index.html` menu markup + engine switch + canvases · `cfg.js` `Cars` roster, `Cfg` settings, `Rec` best laps · `menu.js` -> `Menu` · `main.js` also holds `Game` (menu/play/pause) and the sfx
- (older) `index.html` overlay + canvases (#c WebGL, #h HUD) · `track.js` track + `Track.mu(x,y)` grip · `input.js` -> `Input.S`
- `physics.js` -> `Car` (`control()` per frame, `step(dt)` ~480 Hz) · `render.js` -> `Render.draw/skid/clear` · `hud.js` -> `Hud.draw` · `main.js` loop, audio, skids, lap timer
- Units SI. Physics: x fwd / y right, yaw clockwise; three.js: world x->x, world y->z, car local +x fwd, +z right. Gears: 1 3.6, 2 2.2, 3 1.5, 4 1.1, 5 0.85, R -3.4, final 3.7.

## Known issues / notes
- Opened only in headless Chromium so far (session 5: clean console). The 2 s day/night blend is dt-based; headless GL is ~5 fps so it looks slower there. First job next session: real browser + pad, check frame rate with shadows (2048 map, ~1400 instanced trees), tune.
- `Render.snapTime(k)` jumps the time of day instantly (handy for headless screenshots; headless GL is slow so the 2 s blend never finishes).
- Day mode: sun direction fixed (`SB` in render.js) so shadows always fall the same way; cockpit view uses rougher paint (`bodyM.roughness` .8) to avoid sun glare on the bonnet; car env-map is baked once at start (`PMREMGenerator`, falls back silently if unsupported).
- Low end GPUs: if shadows are slow, drop `sun.shadow.mapSize` to 1024 or set `R.shadowMap.enabled=false` (everything else still works).
- Steering lock vs speed tightened (`dm`, v/9 in `Car.control`); needs tuning on a real pad.
- Triggers read from `buttons[6/7].value` (standard mapping); some pads report axes: add fallback.
- Clutch bite point, idle assist, camera/light brightness are untuned.

## Next steps (priority order)
(-2) Real phone/tablet check of touch.js: thumb reach, sizes, auto-clutch feel (`autoClutch()` constants .62-.4*lock/1800), maybe tilt steering option, haptics (`navigator.vibrate`) on gear tap, pause-menu focus on touch.
(-1) Multiplayer: test across two real machines / networks, add rematch, car-car collisions (needs a shared-impulse scheme), more than 2 players (host relays), optional TURN for strict NATs, ghost headlight/smoke polish.
0. Sessions 4-5 stuff only seen in headless Chromium: menus, garage, engine switch, all sounds (never heard), tree crash thud, day/night blend feel. Check them with real eyes/ears first.
1. Verify in browser + controller; fix whatever breaks; tune steering, clutch bite, grip, light levels.
2. Four-wheel model (lateral weight transfer, per-wheel load, open diff / handbrake).
3. Collisions with edge posts/cones/barriers, sectors, reset-on-flip, optional damage.
4. Graphics polish: rear-view mirror, rain/fog, headlight cones at night, wheel arches/rim detail, dusk sun azimuth, more tracks.
5. Button remap, auto/manual (auto clutch) option, more tracks / track select, per-car tuning pass, more car body shapes.
