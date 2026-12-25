# Charvik Adventures

A browser platformer in one HTML file. 8 chapters, 8 animal wardens, 11 spirit powers, 3 playable explorers — no build step, no framework. Level art, articulated boss characters, and audio are generated in code. Boss paintings appear on introduction cards; playable bosses use jointed 2D characters with moving legs, heads, tails, jaws, wings, and trunks.

**Play online:** https://devtripathix.github.io/charvik-adventures/

**Play locally:** open `game.html` in any modern browser (desktop or phone), or serve the folder (see below) so the `assets/` images load.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | `←` `→` or `A` `D` | D-pad (left) |
| Jump / Spirit Wings | `Space` `W` `↑` (tap again mid-air) | Jump button |
| Fireball | `J` or `X` (hold to auto-fire) | Power button |
| Wind Dash | `K` or `C` | Power button |
| Titan Shield | `L` or `V` | Power button |
| Spirit Slam | `S` or `↓` in mid-air | Slam button |
| Spirit Shop (at torches) | `E` | Shop button |
| Pause | `P` / `Esc` | Pause icon |

Touch controls appear automatically on coarse-pointer devices.

## Chapters & wardens

| # | Chapter | Warden | Lair | Reward |
|---|---|---|---|---|
| 1 | Sunset Cove | Crab King | The Barnacle Trench — storm coast, shipwrecks | Wind Dash |
| 2 | Whispering Jungle | Jungle Tiger | The Canopy Charnel — ironwood basin, god rays | Spirit Slam |
| 3 | Echo Caverns | Cave Wolf | The Den of Howls — limestone amphitheatre | Spirit Light |
| 4 | Frostpeak | Frost Dragon | The Rime-Spire Caldera — blue ice, crevasses | Frost Dash |
| 5 | Murkfen Swamp | Murk Elephant | The Sunken Riverbed — mangrove, mud flats | Spirit Siphon |
| 6 | Viper's Hollow | Poisonous Snake | The Toxic Cenote — venom pools, glowing spores | Sky Glide |
| 7 | Ember Forge | Magma Bear | The Basalt Crucible — lava channels, embers | Magma Ward |
| 8 | Sunken Megalopolis | Godzilla | The Drowned City — flood, neon, radioactive lightning | Awakened Form |

Each boss uses a distinct sequence with a visible warning, a committed attack, and an exposed recovery window:

- Crab King: sideways scuttle, bubble barrage, pincer snap, ground rush.
- Jungle Tiger: stalk, roar shockwave, targeted pounce, forepaw claw swipe.
- Cave Wolf: retreat to flank, bite, low lunge, howl; summons two cubs once at half health.
- Frost Dragon: wingbeats, aimed frost volleys, diagonal dive, landing shockwave, perch and takeoff.
- Murk Elephant: heavy walk, trunk jet, planted foot shockwave, ground charge.
- Poisonous Snake: undulating slither, coiled strike, venom spit, rear tail sweep.
- Magma Bear: forepaw swipe, quake with falling rocks, enraged ground charge.
- Godzilla: heavy gait, dorsal charge warning, atomic breath, rear tail sweep, foot shockwave.

Aim is locked before an attack starts. Stomp or fire at exposed bosses after their attacks. Frost projectiles briefly slow the explorer. Bosses stop at channels instead of walking over open air.

Each chapter gives one power from a mid-level stone totem and one from its warden. Progress (unlocked chapters, powers, per-chapter ranks) is saved in `localStorage`.

**Test keys** (island map): `U` unlocks all chapters, `I` awakens all powers.

## Warden lairs & sound

- **Detailed animated 2D bosses.** Eight transparent animation atlases provide four locomotion poses and four action poses per boss. Combat states select walking, anticipation, attack and recovery art at a consistent scale. A connected-component importer removes neighboring-frame fragments while preserving the original PNGs. The articulated canvas renderer remains available if an asset fails to load. Snake and Godzilla remain in the roster.
- **Distinct dens.** Tide channels, jungle ruins with river and bones, cave spikes and staggered ledges, ice over a lava rift, temple mud with elevated stone refuges, a toxic cenote, two magma channels, and flooded city ruins. Boss portraits no longer cover the playable arena.
- **Jungle ambience.** Continuous filtered forest air with cicada and bird events. Fades out when leaving gameplay, follows sound-effects volume, and respects mute.
- **HUD.** Locked power buttons are hidden; boss health and spirit have separate placements on desktop and narrow screens. Touch jump supports holding and releasing for jump height and glide.

## Regression checks

```bash
node tests/boss-regression.cjs
```

Runs the actual game state machines with stubbed browser drawing/audio at 30, 60 and 120 fps. Covers every attack sequence, half-health cubs, recovery, defeat/reward, jungle audio lifecycle, shield duration, retry cleanup, and touch input. Also verifies scenery at 18 camera positions per chapter, texture confinement to solid ground, removal of screen-edge decorations, and sprite source rectangles/action selection. 816 checks currently pass. Desktop browser spot checks covered all eight stages and bosses, plus all 64 imported poses. These checks do not replace full campaign balancing or mobile-device playtesting.

## Run locally

```bash
cd "Charvik adv"
python -m http.server 8026
# then open http://127.0.0.1:8026/game.html
```

On a phone on the same Wi-Fi, bind to all interfaces and open `http://<your-lan-ip>:8027/game.html`:

```bash
python -m http.server 8027 --bind 0.0.0.0
```

## Files

- `game.html` — the whole game (code, level data, canvas art, procedural audio)
- `assets/boss_*.jpg` — the eight warden lair paintings (1280×720), used for boss introduction cards
- `assets/cut/*.webp` — retained artwork from the earlier cutout implementation
- `assets/boss-sprites/*.png` — original transparent boss animation atlases
- `assets/boss-sprites/frames.json` — reviewed atlas source rectangles (mirrored in the inline game runtime)
- `assets/boss-sprites/PROMPTS.md` — generation prompts and provenance
- `tests/boss-regression.cjs` — deterministic boss and lifecycle regression checks
- `index.html` — redirect, so a static host serves the game at the site root
- `game.html.txt` — early snapshot of the first prototype (kept for reference)

## License

Personal project — do what you like with it.

## Scenery stability fixes

Scenery uses a fixed world baseline per chapter and continuous horizontal parallax. It no longer samples the terrain under the screen center, skips an entire layer over pits, or wraps the camera every 2400 pixels. Ground detail is restricted to visible solid tiles. The screen-fixed black foreground silhouette band has been removed. Cave sky decorations are suppressed by chapter, independently of boss portrait loading. Delayed chapter announcements are scoped to the current level start.

Boss health now uses a compact dark panel with readable segmented health and a distinct spirit meter. Artwork is detailed 2D sprite animation, not a 3D model; longer animation cycles and more in-between attack poses remain possible polish work.

## Reactive boss behavior

Bosses choose attacks using distance, relative height, facing and recent attack history, with reduced weight for immediate repeats. Movement has species-specific intents and variable decision timing: crab scuttling, tiger stalking, wolf flanking, dragon aerial patrol, elephant advance, snake slithering/coiling, bear prowling, and Godzilla's heavy advance. Walking animation follows distance traveled rather than running while stationary. Attacks retain locked aim, anticipation and exposed recovery windows. Terrain checks prevent walking into channels or climbing steep ledges instantly.

Regression simulations vary player position and height over 150 seconds per boss at 30, 60 and 120 fps, and separately verify movement variety, timing variation and tiger proximity-based attack selection. The latest AI changes have automated coverage; live browser verification remains pending while local browser access is disabled.

## Momentum and overview

Ground bosses now accelerate and brake with species-specific weight, smoothly turn visually, and lean into motion. Predators can predict a short portion of the player's movement when committing to a leap. Some attacks allow one contextual follow-up, with a fresh warning, followed by guaranteed recovery. Recovery lengths differ by creature; dragon breath volleys are bounded before landing.

The canvas shows more world area while keeping HUD controls at their normal size. Boss encounters place the floor lower in the frame to show more airspace and ledges. The former `.zwork/playtest.html` now redirects to `game.html`, removing the accidental developer button strip. Automated checks cover acceleration, braking, charge startup, viewport scaling and bounded combos. Live desktop spot checks resumed on October 30; full campaign balance and mobile-device playtesting remain outstanding.
