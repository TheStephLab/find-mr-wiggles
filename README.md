# Find Mr. Wiggles

A busy seek-and-find web game with original storybook artwork. Mr. Wiggles has wandered off again. Search a living crowd across five bustling locations.

**Play:** https://thestephlab.github.io/find-mr-wiggles/

![Mr. Wiggles character sheet](assets/mr-wiggles-reference.jpg)

## Features

- **3D scenes**: a tilted perspective camera instead of a bird's-eye map. Upper concourses sit a storey above the halls below, escalators really climb between them, and shops, pillars, trains and planes are solid 3D objects.
- **Walk behind things, always reappear**: people pass behind kiosks, pillars and departure boards, but nobody, Mr. Wiggles included, stops anywhere the camera can't see. Routes favour open ground, so anyone who slips out of view comes back within a few seconds.
- **Living scenes**: everyone is busy doing things. They walk, jog, ride escalators and travelators, queue at check-in and security, browse kiosks, sit on benches, read the paper, play the station piano, watch the busker and wait on platforms while trains arrive and depart.
- **Detailed transport**: rounded mainline cabs, roof equipment and bogies; cream-and-teal metro coaches with sliding doors; and fictional airliners with tapered fuselages, swept wings, engine fans and landing gear.
- **Realistic people**: real-world proportions (bigger heads for children), jointed limbs with a proper walking and jogging gait, and shaded clothes, faces, hair and hats, drawn from the front, back and side.
- **Mr. Wiggles is always the same**: striped teal and orange hat with a feather, purple curly hair, mismatched glasses, a pink nose, a rainbow scarf, a patchwork coat, a satchel, striped socks, curly boots and a knobbly lantern stick. A new random seed puts him somewhere different every game.
- **Five locations**, all fictional:
  1. **Whistlebury Junction**, a train station with platforms, a concourse and a metro hall.
  2. **Skyhaven International**, an airport with an apron, gates, travelators, security, check-in and baggage reclaim.
  3. **Copperleaf Galleria**, with an upper shopping gallery, escalators, food court and coin fountain.
  4. **Little Lantern Market**, a village square of produce stalls, flower sellers, cafes and delivery activity.
  5. **Bramblewick Fairground**, with the moving Moonwheel, carousel, game stalls, queues and performers.
- **Five difficulty levels** (Relaxed → Expert). Higher levels give a bigger scene, a bigger crowd, more props, more of the crowd in his colours, a slower hint and a less forgiving tap. They also add more *look-alikes* who share some of his traits but never his hat and hair together.

  | Level | Crowd | Look-alikes | Max shared traits | Hint cooldown |
  | --- | --- | --- | --- | --- |
  | Relaxed | ~70 | 4% | 1 | 6 s |
  | Easy | ~150 | 12% | 1 | 9 s |
  | **Normal** | ~260 | 24% | 2 | 15 s |
  | Tricky | ~350 | 30% | 2 | 20 s |
  | Expert | ~430 | 36% | 3 | 25 s |

  Crowds are capped at 480, and low-powered devices get about 25% fewer moving people.
- **Pinch to zoom and drag to pan** on touch screens. Mouse wheel, trackpad pinch and keyboard work too.
- **Progress saved locally** with `localStorage`. There are no accounts. Scene unlocks, completions and difficulty-specific best times stay on your device.
- **Hints, stars and wrong-guess quips**: tap the wrong person and you'll find out who they are.
- **Bonus finds and a Logbook**: every scene has its own named pigeon (Platform Percy in his conductor's cap, Captain Coo in flying goggles, Duchess Plumington in pearls, Crumbs with a stolen baguette and Pom-Pom in a party hat). **Slippery Sid**, a cheeky burglar in a mask, stripy jumper and beanie with a "$" swag sack, turns up in every scene too. He sneaks up to a stall or seat, grabs something that suits the location (a suitcase, a duty-free bag, an ice cream, the prize pie, a balloon), then bolts with a police officer in hot pursuit, stops to gloat, and does it all again. Tapping either one logs it in the **Logbook** (home screen or pause menu) and never counts as a wrong guess. The Logbook also tracks eight **achievements**, from *Bird Spotter* to *Seen It All*.
- **Detail that grows as you zoom**: close-ups gain tile grout, bevels, speckles and hairline cracks, a fine material grain on every floor, catch-lit prop edges, fabric weave and folds on clothes, eyelids and lashes, and feathers on the special pigeons. Kiosk shelves fill with stock and price tags, shop windows show their wares, and departure boards list real flights and calling points. All of it is baked into the caches the renderer already keeps, so zoomed-out frames do exactly the same work as before.
- **Works offline** as an installable PWA, with self-hosted fonts and no runtime dependencies.
- **Versioned releases**: the home screen shows which version is live, with links to its release notes on GitHub and a one-time "New" badge after each update.
- **Smooth on phones**: resolution adapts to the device (up to the screen's native 3× for extra sharpness, lower when frames run slow), high-refresh screens are paced to 60 fps to save battery, and close-ups reveal finer cloth, stitching and facial detail.
- **Accessible**: keyboard play with a crosshair, screen-reader announcements, native `<dialog>`s, reduced-motion support and a "calmer crowds" setting.

## Controls

| Action | Touch | Mouse / trackpad | Keyboard |
| --- | --- | --- | --- |
| Look around | Drag | Drag | Arrow keys / WASD (move crosshair at picture edges) |
| Zoom | Pinch, or the + / − buttons | Scroll wheel / pinch | `+` / `-` |
| Guess | Tap a person | Click a person | `Enter` (checks the crosshair) |
| Log a bonus find | Tap the pigeon or Sid | Click them | `Enter` at the crosshair |
| Hint | Hint button | Hint button | `H` |
| Pause | ☰ | ☰ | `Esc` / `P` |

## Running locally

No build step and no dependencies. Requires Node 20 or later, used only for the dev server and tests.

```bash
npm start        # http://localhost:8080
npm test         # node:test unit + simulation tests
```

You can also open the folder with any static file server. ES modules need `http://`, so opening the file directly with `file://` won't work.

## Versions and releases

Every version of the game is published as a [GitHub Release](https://github.com/TheStephLab/find-mr-wiggles/releases), so players can see what's new. The home screen shows the live version with a *What's new* link to its release notes, and Settings → *About this version* links to every version. Returning players see a "New" badge once after an update, until they open the notes.

- `js/version.js` holds the version (semantic versioning: a patch for fixes, a minor version for new features or scenes). `package.json` and the offline cache name in `sw.js` (`wiggles-<version>`) must match it, so every release installs a fresh offline shell.
- [`CHANGELOG.md`](CHANGELOG.md) holds the release notes, newest first, written for players.
- GitHub Pages serves `main`, so the version on `main` is the live game. The [Release workflow](.github/workflows/release.yml) runs on every push to `main`. The first time a version arrives, it tags `v<version>` and publishes that version's changelog section, a link to play, and GitHub's list of merged pull requests. Later pushes of an already released version do nothing.

To release:

```bash
npm run release -- 1.2.0   # sets the version everywhere and starts a CHANGELOG.md section
# replace the TODO in CHANGELOG.md with what's new, then open a pull request
npm run release:check      # also part of npm test: versions agree and the notes are written
npm run release:notes      # preview the GitHub Release text
```

Merging the pull request puts the version live and publishes its release together. Changes merged without a version bump go live too, but stay unannounced until the next release.

## Architecture

```
index.html, css/styles.css     UI shell (screens + <dialog>s), storybook patchwork theme
js/main.js                     App controller: screens, dialogs, settings, progress wiring
js/version.js                  The live version and its GitHub Release links
js/core/                       Pure, framework-free utilities (unit-tested)
  rng.js                         Seeded PRNG (mulberry32)
  storage.js                     Versioned localStorage progress (incl. bonus discoveries) with safe fallbacks
  achievements.js                Achievements derived from completions and discoveries (nothing extra stored)
  lod.js                         Zoom level-of-detail: device pixels per unit, detail thresholds, stable hash
  difficulty.js                  Difficulty presets → world size, crowd, props, decoys, hints
  projection.js                  One-point perspective: world (x, y, z) → picture
  camera.js                      Pan/zoom/pinch maths
  quality.js                     Adaptive render resolution (device pixel ratio 1×–3×)
  canvas.js                      Offscreen cache bitmaps: prompt release, context-loss detection
  nav.js                         Navigation graph, Dijkstra pathfinding, queues
  geometry.js                    Rect/segment helpers and a static rect grid index
js/game/
  people.js                      Character "looks"; Mr. Wiggles is a frozen look; decoy rules
  draw-person.js                 One figure model for everyone: views, gait, arm poses, far LOD
  figure/                        Figure parts: core (rig, gait, shaded limbs), head, clothes, items
  sprite-cache.js                Budgeted atlas of pre-rendered character frames
  agents.js                      Crowd behaviour state machine (travel/activity/queue/fixed)
  crowd.js                       Bounded spatial neighbour steering and safe arrivals reentry
  world.js                       Builds a world from a scene + difficulty + seed
  extras.js                      Bonus finds: per-scene pigeons, Sid's capers, spawning
  caper.js                       Slippery Sid's prowl → grab → flee → gloat loop and the chasing officer
  star-pigeon.js                 Each scene's named pigeon: behaviour, hit testing, zoom-detailed drawing
  renderer.js                    Perspective floor cache, culling, depth sorting, sprite blits
  input.js                       Pointer Events: drag, pinch, tap, wheel, inertia
  game.js                        One play-through: loop, timer, guesses, hints, celebration
js/scenes/
  index.js                       Scene registry (order = unlock order)
  kit.js                         Scene-building API (levels, floors, 3D props, POIs, queues, escalators, occlusion)
  builders.js                    Composite builders (kiosk, bench, plant, pillar, signs…)
  draw3d.js                      3D helpers: extruded boxes, camera-facing planes, side quads
  detail.js                      Zoom-revealed detail tiers (near: stock and boards; close: small print)
  props.js                       Reusable 3D props (benches, kiosks, pillars, escalators…)
  transport.js                   Detailed transport artwork; cached aircraft and metro bodies
  flight.js                      Aircraft/gate lifecycle, continuous flight geometry and runway reservation
  venue-props.js                 Shared facades, trees, tables, fountains and bunting
  train-station.js, airport.js   Transport locations
  galleria.js, market.js,
  fairground.js                  Shopping, village and fair locations
sw.js, manifest.webmanifest    Offline support / installable app
CHANGELOG.md                   Player-facing release notes, one section per version
scripts/release.js             Version bump, consistency check and release notes (no dependencies)
.github/workflows/release.yml  Publishes each new version on main as a GitHub Release
```

**Rendering.** The world is a ground plan (x across, y into the scene, z up). A one-point perspective camera projects it into a *picture* that you pan and zoom over. Far things shrink and converge, floors foreshorten, and people and props stand upright. The backdrop and floor are rendered once: the flat floor plan is drawn in bands and warped into perspective strip by strip (Mode 7 style). When you zoom in past that bitmap's resolution, a sharp copy of just the visible area is rebuilt once the camera settles. Its fit check uses picture-clipped coverage and the achievable pixel budget, so picture edges and high-density displays cannot trigger a fresh raster every frame. Cache bitmaps are freed as soon as they are replaced (one scratch strip is shared while warping), not left for garbage collection. Browsers may still discard them: Chrome can lose a canvas under GPU memory pressure and restore it blank, and Safari refuses new canvases once its canvas memory is spent. A lost floor, close-up, prop bitmap or sprite page is redrawn when next needed; if a floor cannot be allocated, cached extras are freed and a softer floor is drawn instead. Props are real extruded boxes, or artwork on camera-facing planes. Everything is depth-sorted by its nearest ground line, so people walk behind and in front of things. Labels too small to read are drawn as smudges.

**Zoom-revealed detail.** Alongside the surface texture from `js/core/lod.js` (see *Zoom detail for scenery*), which reads the canvas transform, every scenery draw also receives the device pixels per world unit it is drawn at (`draw(ctx, time, P, density)`; the raster scale for cached artwork). Scenery uses this to add content rather than texture. Far away, a kiosk, shop or flight screen is a few cheap shapes. From 2.2 px/unit (`NEAR` in `js/scenes/detail.js`):
- shelves fill with recognisable stock: scored loaves, lidded cups, sweet jars, labelled bottles, bucketed flowers and titled spines;
- shop windows show goods that suit the shop, and upstairs windows get curtains and lamps;
- Skyhaven's flight screens and gate desks list real departures: time, flight number, destination, gate and live status from each gate's aircraft.

From 4 px/unit (`CLOSE`) small print appears: price tags, counter menus, an OPEN card, and the station board's calling points and coach counts. Cached artwork is re-rasterised automatically as the camera zooms in, so the extra drawing is paid once per close-up and never at a distance.

Immutable structures can opt into `kit.addProp({ cache: true, ... })`: benches, planters, kiosk artwork, pillars and station ironwork are rasterized at sufficient display density, then still blitted in their original depth positions. Live artwork that changes only occasionally can instead pass a `cacheKey`: a cheap state signature (a function of simulation time for props, or a value plus a stable `cacheId` object for depth-sorted dynamic parts, which are rebuilt every frame). Its bitmap is reused while the key holds and redrawn as vectors while the key keeps changing, so a train standing at a platform or the departures board between updates costs one `drawImage`, while a moving train stays live. Preparation is limited to two structures per frame during play (16 behind the start card), visible entries are pinned against eviction, oversized/unprepared structures remain full vectors, and fonts finish loading before artwork is retained. Clocks, photo-booth feedback and gate displays stay live by default. The former six-megapixel detail allowance is partitioned into four megapixels for the close-up floor and two for static props, without increasing the total cache cap. Normal desktop and emulated-phone close-ups remain below the floor cap; unusually large high-density viewports trade some floor resolution for bounded memory, not character detail.

**Characters and smooth frame rates.** Continuous shaded limb silhouettes join at elbows and knees. A two-bone gait solves the joints from grounded stance and lifted swing trajectories, so a planted foot moves backwards relative to the body rather than sliding forwards. Facing follows the final projected movement, including ramps: eight directions use five canonical sprite orientations, with left views mirrored. Rolling luggage is solved from the transformed pulling hand to a fixed ground contact; body bob/lean cannot lift its wheels or detach the handle. Drawing detailed figures directly is too expensive for hundreds of people every frame. Each animation frame is therefore rendered into a 1024² sprite atlas and blitted with `drawImage`. Frames are keyed by look, quantised pose (8 walk frames, 4 action frames) and scale bucket (steps of about 26%, rounded up to avoid under-resolved exact hits). Smoothness comes first:

- Preparation runs before depth-ordered drawing, and each visible person's sprite lookup is made once per frame and reused while drawing. People without compatible detailed coverage come first, then under-resolved sprites, then animation refinements. The least recently prepared look wins ties, so the back of the crowd cannot monopolise the budget. Mr. Wiggles and decoys use exactly the same rules.
- Each playing frame may prepare at most 4 sprites, with a target of about 5 ms. Canvas rasterisation is deferred, so counting sprites matters as much as timing them. The budget drops automatically after slow frames. One sprite may exceed the estimated time target rather than leaving large figures permanently unprepared; the count limit still applies.
- Until a sprite is ready, the closest cached scale or animation frame with the same direction, upright/seated stance, action and carried item stands in. Brief walking/jogging stops can hold an existing full-detail upright pose instead of losing coverage; exact frames still distinguish walking, jogging and standing. Seated, wrong-facing, old suitcase and wrong-action artwork cannot leak into that fallback. Lookups index only the compatible family rather than scanning the person's entire pose history, and drop evicted entries as they find them. Cold starts, new facings and newly revealed people can briefly use a cheap figure while their bounded preparation converges.
- The scene is built behind the start card, so the visible crowd is prepared before the clock starts.
- Atlas pages are recycled least-recently-used first, capped by device memory (8–20 pages).
- Tiny figures (under 7 CSS pixels) and scene thumbnails intentionally use simple rendering. Close-ups just beyond the atlas's half-page sprite limit reuse the largest sprite that fits, drawn at most 1.35× larger, instead of redrawing every near figure as vectors each frame; only figures larger still are drawn directly. Thumbnail floors have a separate half-megapixel cap.
- **Close-up detail.** Figures rasterised at 5 or more device pixels per world unit (about 200 pixels tall: close-up sprites, direct draws and the menu/HUD portraits) add a finer level of detail: woven cloth (twill coats, sleeves and trousers, plain-weave shirts), hem and shoulder stitching, trouser creases and knee wrinkles, eyelid creases, lashes and iris rims, nostrils, lip highlights, finger lines, sole stitching and individual hair strands. Because it is baked into cached sprites, it costs nothing per frame, and it applies to everyone alike, Mr. Wiggles and look-alikes included.

Frame rates depend on the device, viewport, pixel density and camera movement; headless desktop measurements are not a physical-phone guarantee. Cache counters expose rendered sprites, exact hits, compatible fallbacks, misses and coarse fallbacks (more than one scale bucket below the requested resolution) for repeatable coverage and zoom checks.

**Phones and battery.** The render loop is tuned for mobile hardware:

- **Adaptive resolution.** `core/quality.js` sets the canvas pixel ratio. It starts at the previous fixed ceiling of 2.5× (or the screen's own ratio if lower). After half-second windows of sustained slow frames with a busy main thread it steps down (to 1× at worst); after sustained 60 fps headroom it steps back up, as far as the screen's native ratio (up to 3×) for extra sharpness. A level that proved too slow is not retried for 20 seconds, and an OS frame-rate cap with an idle main thread (such as a battery saver) never lowers resolution. The renderer reads the ratio back from the canvas size, so changes need no other coordination.
- **60 fps pacing.** 90–144 Hz screens are paced to about 60 rendered frames per second, instead of simulating and redrawing the crowd up to twice as often for little visible gain. Drag inertia is time-based, so a flick glides the same on every refresh rate.
- **Lean simulation.** Crowd steering uses integer grid cells, reused scratch buffers and order-independent neighbour checks, sorting only when more than 24 candidates must be trimmed. Pathfinding reuses its buffers, and path jitter and corner cutting query a grid index of blockers instead of every blocker. Culling reads cached per-look sprite bounds without allocating. These changes are exact: a fixed seed reproduces the same crowd as before.
- **Quiet UI.** The static HUD portrait of Mr. Wiggles is drawn once instead of every frame, the turning "Meet" portrait only when it turns, and waving portraits at most 30 times a second.

**Transport.** Mainline bodies and barrel roofs are projected in world space, with side glazing, doors, underframes and wheels. A car standing at a platform is cached by its position and door state; while it moves, wheel hubs, window glints, door seams and roof grilles are skipped when they would be under about 1.6 device pixels per world unit. Aircraft and metro side bodies are rasterised lazily at 3 pixels per world unit and reused while moving; aircraft have separate left/right artwork to keep airline names readable. Metro door pockets and panels remain animated independently of the cached body. Scene code still owns arrival, dwell, departure, taxiing, bounds and depth ordering; edge clipping hides whole portions of metro cars rather than squeezing their windows and doors.

**Zoom detail for scenery.** `js/core/lod.js` reports how many device pixels one unit covers under the current canvas transform, so scenery can add detail as you zoom without extra per-frame work. Above a *fine* threshold, floors gain tile grout, bevels, speckles and hairline cracks, plus a world-anchored grain pattern applied with one pattern fill per band; boxed props gain edge highlights and contact shading. The special pigeons also gain eye rings and toes, and above an *ultra* threshold, feathers. Floor and prop detail is rasterised into caches the renderer already keeps (the settled close-up floor bitmap and static prop bitmaps). Figures use the close-up sprite detail described above, which also adds elbow folds to sleeves. The sprite fallback search stops early when the same animation frame is cached one scale step away.

**Bonus finds.** Sid and the officer are ordinary agents with a small `brain` hook in `updateAgent`; when the brain returns `false`, the normal state machine runs (path following, queues). Sid only stops on open ground, so like Mr. Wiggles he never lingers out of sight, and after a couple of chases the officer gives up and goes back on the beat. The pigeon is a depth-sorted dynamic `parts()` object. It stays on walkable, fully visible ground on its own level, and flutters away if someone walks into it. Taps check Mr. Wiggles first, then whichever of the pigeon or Sid is nearest the camera, so a person standing in front still blocks the tap. Discoveries are stored per scene with the time they were first logged; achievements are derived from that and from completions.

**Occlusion.** Solid props register picture-space occluders. `kit.visibility(x, y)` samples points over a standing person to work out how much of them the camera can see. Activity spots that would be hidden are removed. People never idle out of sight, and Mr. Wiggles always spawns in view. Path costs through hidden ground are tripled, so people only pass behind things briefly. Tests cap how long Mr. Wiggles can stay hidden.

**Crowd AI.** Each scene lays out a walkable navigation graph (grids around obstacles, plus one-way escalator and travelator links) and *points of interest* (bench seats, kiosk counters, platform edges, the departures board…). Agents pick nearby interests weighted by a "home" area, pathfind with Dijkstra, then do something there. Queues, such as check-in, security and the café, are first-come-first-served, and some even change people: checking in removes your suitcase, and baggage reclaim gives you one. Riders board an escalator one at a time, so every escalator has a short boarding line (kit.escalator defaults to 4 places; Skyhaven sizes its own). Passage lines (security lanes, escalator boarding lines) make their route dearer as they fill, each person ahead, or within 80 units of the tail and about to join, counting as twice the walk their service time is worth. People choose a line when they reach it rather than when they set off: they walk to a shorter parallel line if there is one, and give up the trip if every line is full to its ropes, then find something to do on their own floor for 30 seconds. Giving up a passage line (after at most 45 seconds on escalators) releases any activity spot reserved at the destination. People join a line from within 20 units of its tail and let it walk them to their place. Its order follows who is physically ahead, and each person waits only for those ahead of them, so two people joining at once can never block each other. Once through a passage (a security scanner) with a clear way ahead, people walk straight on rather than converging on its exit point. Riders step from the front of a line onto the stairs only when the step is clear. Someone who gives up sets off again from the last ordinary waypoint, not the line's tail. Scenes where people should mostly stay on one floor set `kit.crossLevel`, the chance that a new task is on another floor (the airport uses 0.25, the galleria 0.35).

Local steering uses a 48-unit spatial grid, at most 96 candidates and 24 neighbours per mover, swept body-clearance checks and a stable keep-right preference. A brief retreat detour breaks congested crossings. Ordinary graph vertices are clear-corner waypoints, not exact appointments that force everyone into the same point. Exact queue and escalator corridors remain constrained; nobody is pushed sideways off a level or into a prop. Escalator and travelator ramps are for riders only: walkers may brush their padded edge to sidestep a crush, never step onto the stairs. Long simulation calls subdivide into steps of at most 50 ms. Small initial overlaps can clear naturally; the crowd is not culled or hidden to fake separation.

**Station life.** Both analogue clocks are live depth layers driven by simulation seconds, including readable second hands; the cached background cannot freeze them. Platform benches have individual reserved sit/dwell/leave activities, with open ironwork shelters and planters. The photo booth reserves at most two non-target visitors: approach, enter, four-second use, then exit. Its curtain and occupancy light follow actual visitors. Mr. Wiggles never enters a hidden interior.

**Airport life.** Departures and Arrivals each have a pair of escalators boarded from orderly lines: short lines between the security scanners and the Departures stairs, and roped lanes on the gates level for Arrivals. The levels connect only through security and these lines; the scanner exits sit inside the security enclosure and lead nowhere else, so no route can slip through its walls. The twin Departures lines are linked, so switching to the shorter one is a step sideways rather than a walk back past the scanners. Greeters wait at a meeting point beside the Arrivals escalators, clear of the lanes people step off into. Every gate owns an aircraft, boarding queue and bridge route. Aircraft progress through boarding, pushback, taxi-out, accelerating takeoff/climb, off-screen wait, approach, descending landing and taxi-in. A FIFO runway reservation prevents conflicting aircraft movements. Boarding stays open while awaiting that slot; the seven-second final call starts only when the runway is reserved, and admitted bridge travellers enter before pushback. Repositioning only happens beyond the projected picture edges. Gate displays and service follow the aircraft state; a closed-gate queue wait is capped at 55 simulation seconds. Non-target travellers visibly walk down the bridge before a bounded off-scene interval and return through an arrivals exit; the target never boards. The reclaim belt has moving slats, rounded ends, oriented grounded bags and an island/signage. Waiting travellers collect an actual nearby circulating bag; missing bags replenish at the feed point, not at arbitrary positions. Terminal planters, extra seating and location-appropriate trees retain their navigation/depth/occlusion geometry across all five locations. Flocks of pigeons remain in the station and market, and every location has one special named pigeon (see *Bonus finds*).

## Adding a scene

1. Create `js/scenes/my-scene.js`. World units: `x` across, `y` into the scene (0 is the far edge), `z` up. A person is about 40 units tall.

   ```js
   import { addKiosk, addBench, addPlant, scatter } from './builders.js';
   import { tiles } from './props.js';
   import { drawBox, onFront } from './draw3d.js';

   export const fairground = {
     id: 'puddleford-fair',          // unique, stable (used for saved progress)
     title: 'Puddleford Fair',       // fictional names only
     kind: 'Fairground',
     blurb: 'Candyfloss, carousels and very long queues.',
     aspect: 1.15,                   // width / depth of the ground plan
     crowdFactor: 1,                 // >1 for busier scenes
     thumbColour: '#c9476e',
     view: { topPad: 200 },          // picture space above the far edge for tall things
     build(kit) {
       const { W, H, P } = kit;      // world size (already scaled for difficulty) and the projection
       kit.defineLevel('ground', { x: 0, y: 0, w: W, h: H }, { z: 0 });  // use z > 0 for raised levels
       kit.roles = [{ role: 'tourist', weight: 3 }, { role: 'child', weight: 2 }, { role: 'elderly', weight: 0.5 }];
       kit.backdrop = (ctx) => { /* sky, back walls… drawn in picture space, cached */ };
       kit.addFloor({ x: 0, y: 0, w: W, h: H }, (ctx, view) => tiles(ctx, { x: 0, y: 0, w: W, h: H }, 48, '#8fbf6a', '#86b562', view));

       // A custom 3D prop: sorted by its nearest ground line, solid so it can hide people behind it.
       const tent = { x: W / 2 - 60, y: 300, w: 120, d: 80, h: 70, z: 0 };
       kit.addProp({
         y: tent.y + tent.d,
         box: tent,
         solid: true,
         block: { x: tent.x, y: tent.y, w: tent.w, h: tent.d },
         draw: (ctx, t, P) => {
           drawBox(ctx, P, tent, { front: '#e05a4f', top: '#f2c94c' });
           onFront(ctx, P, tent.x, tent.y + tent.d, 0, (c) => { c.fillStyle = '#fff'; c.fillRect(50, -40, 20, 40); });
         },
       });

       // Ready-made props (they register blockers, staff and activity spots)…
       addKiosk(kit, { x: 200, y: 520, name: 'Candyfloss', colour: '#ff6fb5', colour2: '#fff', goods: 'sweets', queue: true });
       scatter(kit, { x: 60, y: 60, w: W - 120, h: H - 120 }, kit.count(8), 50, 20, (x, y) => addBench(kit, { x, y: y + 16 }));
       scatter(kit, { x: 60, y: 60, w: W - 120, h: H - 120 }, kit.count(6), 24, 18, (x, y) => addPlant(kit, x + 12, y + 10));

       // …then the walkable grid last, so it routes around them.
       kit.grid({ x: 40, y: 40, w: W - 80, h: H - 80 }, 60);
     },
   };
   ```

2. Register it in `js/scenes/index.js` (array order is unlock order) and add the file to `SHELL` in `sw.js` so it works offline. Then release it as a new version (`npm run release -- <version>`; see [Versions and releases](#versions-and-releases)), which also renames the offline cache.
3. Run `npm test`. The scene-integrity tests automatically check every registered scene at every difficulty:
   - the nav graph is fully connected and every point of interest is reachable
   - no activity spot is hidden, and nobody idles out of sight
   - Mr. Wiggles spawns in view and always reappears from behind obstacles
   - the crowd keeps moving and people use escalators where the location has multiple levels

4. Draw animated scenery from the supplied simulation time, never fresh randomness during rendering. Put clocks and other changing details in live props, not the cached backdrop; if they change only now and then, give them a `cacheKey` so phones can reuse the artwork in between. Dynamic objects can expose `update(dt, time)` and either `draw(ctx, time, P, density)` or depth-sorted `parts()`. Use `isNear(density)` / `isClose(density)` from `js/scenes/detail.js` to add detail that only appears up close. Inspect complete activity cycles, the whole location and close-ups as well as running tests. `js/game/crowd.js` owns local clearance; `js/scenes/flight.js` owns aircraft geometry/lifecycle. Include new runtime modules in the offline shell.

Useful kit APIs: `addProp` (3D, with `solid` occluders, `cache: true` for immutable artwork or `cacheKey(t)` for occasionally changing artwork), `addDynamic` (animated things: `draw` underlays or depth-sorted `parts()`, like trains), `poi`, `queue`, `gateQueue` (queue-gated one-way passage; `connectExit: false` for exits inside an enclosure), `escalator` (climbs between levels from a boarding line; `queue: { length, spacing }` sizes it, `queue: false` removes it), `crossLevel` (set it below 1 to keep most tasks on the current floor), `travelator`, `station` (stationary staff), `zAt(x, y)`, `visibility(x, y)`, `count(n)` (scales with difficulty) and `isFree(rect)`.
## Progress & privacy

Everything is stored under one `localStorage` key (`find-mr-wiggles:progress`) on your device. Nothing is sent anywhere. Schema v3 stores one `scenes` history, only `difficulty` / `reducedMotion` settings, and optionally `seenVersion`: the last version whose release notes you opened, used only for the "New" badge. Release-note links open GitHub in a new tab.

One-way save migration preserves original v1 scene records and v2 `modes.animated.scenes` records, including completions, play counts, stars, timestamps and every difficulty best. Unlocks follow those completions. The old selected setting is ignored; the game always moves. The removed v2 Classic history and mode preference are discarded, never merged or archived. These historical names appear only in this migration documentation and compatibility fixtures; runtime migration reads only the v2 moving-game history. Valid old saves are rewritten immediately as v3. If writing fails, the original durable save remains intact for retry.

Corrupt or unavailable storage, such as in private browsing, is reported with a console warning and falls back to in-memory play; malformed saves are not overwritten on load. Settings → *Reset progress* clears the scene history and logbook discoveries (and therefore achievements) but retains difficulty and calmer-crowd preferences. Discoveries are an additive v3 field: older v3 saves simply start with an empty logbook, and invalid entries are dropped on load.

## Credits

- Mr. Wiggles character design: the original character sheet in `assets/`.
- Fonts: [Grandstander](https://fonts.google.com/specimen/Grandstander) and [Atkinson Hyperlegible](https://fonts.google.com/specimen/Atkinson+Hyperlegible), both under the SIL Open Font License and self-hosted for offline play.
- All places, airlines and destinations are fictional.
