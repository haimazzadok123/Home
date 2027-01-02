# Napkin Runbook

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-12-01] Default branch is `claude/travel-route-planner-poi-xs399b`, not `main`; pushing it redeploys the live Pages site**
   Do instead: open PRs against that branch, and merge without asking: on 2026-12-28 the user said updates may always go to the live site without asking. Test first, and say afterwards what went live.
2. **[2026-12-01] Force-push is blocked after a squash-merged PR**
   Do instead: commit on the work branch, `git merge` the default branch in, push normally.

## Shell & Command Reliability
1. **[2026-12-01] Cloud sessions are ephemeral: anything outside the repo (~/.claude, ~/.config) is lost**
   Do instead: install skills into `.agents/skills/<name>` with a symlink in `.claude/skills/`, and commit them.
2. **[2026-12-27] CDN hosts are blocked in the sandbox, so three.js pages do not load in Playwright**
   Do instead: `npm pack three@<version>` into the scratchpad and answer the jsdelivr URL with `page.route`.

## Domain Behavior Guardrails
1. **[2026-12-20] Full-screen touch games: a global `touchmove` preventDefault also kills scrolling in menus**
   Do instead: skip preventDefault when the target is inside the overlay, give overlays `touch-action:pan-y`, and check the menu at iPhone SE height.
2. **[2026-12-27] Games hub lives twice: `public/games/` in the repo and the claude.ai artifact "המשחקים שלי", and either can be newer**
   Do instead: add a game to both; edit the artifact's live files, never overwrite them from the repo; link back with `../index.html` there, `../games/` here.
3. **[2026-12-27] three.js games on phones: slow frames must not slow the race, and the quality fallback must react to very slow frames**
   Do instead: cap dt at 0.2 s with fixed substeps, drop MSAA first, then pixel ratio, then bloom; mute engine and music on pause; throttle DOM/map drawing; dispose per-race materials. Slide the drawn resolution inside a fixed render target, draw every world once while loading, and use Lambert plus SH light on large rough surfaces.
4. **[2026-12-27] Physics games: a screenshot hides loops and dead balls (pinball slings traded the ball forever)**
   Do instead: run a simple bot over dozens of full games in Playwright, and check game length, idle time, out-of-bounds and max speed; also drop a ball from a grid of points with no input and flag any that stays within 30 units for over 1.5 s (the bot missed a notch at the flipper pivot).

5. **[2026-12-27] 3D flight game (`tools/sky-force-site/game`; `public/sky-force` only redirects to the new address): the sandbox cannot reach the CDN, and terrain crashes hide in screenshots**
   Do instead: `npm pack three@0.185.1` and serve it through a Playwright route; reload the page with every saved craft in localStorage (a saved AC-130 once froze loading for everyone who had picked it); WebKit can be tested with `apt install gir1.2-webkit2-4.1` and python3.12; use `window.__sky` (`setManual`, `setAuto`, `go`, `tick`) to run whole missions with the bot at every difficulty, and read crashes as low damage with lost lives. Every new player aid makes it easier: recheck wins in air battles with a slow, imperfect player (target on hard: wins most, 16:11 with 1-2 losses; numbers are in `LV`, helicopters and escape in `HV`; `__sky.BQ` makes the check pilot clumsy). On a computer there is a key card before the first flight of each craft and a small key list at the side (`rows()`, `STEPS`, `legend()`): every new control needs a line there, and nothing of it may show on a phone. The snowy region is `her` (Mount Hermon, one mission per craft); clouds are ray-marched (`volM`) on quality steps 0-2 and flat below, and the bomber's layer is raised so it does not fly blind. A new mission start height is absolute: check it against the ground there. User's rules for battles: five friends who each take a different target, small waves (5-7) from one side at a time with about 90 s between them, helicopters fire four missiles at once and never stand still by themselves (stick = sides and height). Strike missions, jets and bomber (`pack()`), are a wave of ten jets with no chase at all, by the user's wish: chase is for air battles only. Gunship, armed drone and one-way drone live in the `EO` block, radio lines in the `RAD` block (every new mission needs a line in `ORD`), and measure the time to the first loss with hands off (never under 13 s).
6. **[2026-12-28] Sky Force land files (`tools/sky-force-site/game/land`) are baked on the game's own grid**
   Do instead: after changing `G` or the grid warp, rebuild them with `tools/land/` (see its README), and publish the `land/` files to the artifact too. Real cities and the free flight over Israel (mission `tour`, one for every craft, no weapons, all eight craft in formation) come from OpenStreetMap: Overpass and Geofabrik refuse the sandbox, but Hugging Face `NoeFlandre/osm-geofabrik-raw-pbf-extracts` has the country files. The game also has its own public address, https://sholtim-bashamaim.pages.dev (Cloudflare Pages + KV): after every game update run `python3 tools/sky-force-site/deploy.py`. The privacy page (`game/privacy.html`) promises no storage in the browser and no outside requests: never add localStorage, cookies, CDNs or outside fonts to the game without changing it (test pages seed choices with `window.__seed`). Visits: `python3 tools/sky-force-site/stats.py`, private page and its secret link: see `tools/sky-force-site/README.md` (test visits on 2026-12-29 came from the US; open with `?me=1` in any check so it is not counted; the token has no D1 access). `wrangler pages deploy` fails in the sandbox because the proxy replaces its upload token.

6. **[2026-12-27] Tank game (`public/tanks`): balance hides in numbers, and software rendering makes drawn tests time out**
   Do instead: drive it with `window.__tank` (`setManual`, `setAuto`, `go`, `start`, `tick`), simulate without `draw`, one map per process in parallel; check battle length (about 1.5 to 2.5 min), places and kills per level, stuck tanks and tanks inside buildings. Picture (2027-01-01): scene goes to a half-float target, then contact shade, sun rays and a grade (`present`); a NaN that an 8-bit canvas hides becomes a white square there, so clamp particle ages and look at drawn battles with fires. New lamps or materials must exist from the start (three fixed `LAMPS`). Compare draw time old against new per tier (`setTier`).

7. **[2026-12-27] "Jumps" in 3D games do not show in screenshots**
   Do instead: stub `renderer.render`, log camera and body movement per frame over whole battles, and list the largest steps and slow ticks. Usual causes: camera snapping at walls, shadows redrawn every second frame, several path searches in one frame, first use of a material, and obstacles left over from the previous round (rebuild the map after every battle).
8. **[2026-12-27] Shooters: the user wants to see where shots go and who is coming**
   Do instead: constant tracers and a line of fire, homing weapons that hit once locked, arrows for nearby and aiming enemies, a pause before an enemy's first shot, and a choice of vehicle on the first screen.
9. **[2026-12-28] Submarine battle (`public/submarines`): two camera views of one 3D world, split exactly at the iPhone Duo fold**
   Do instead: test at 669x951 and 951x669 (Duo open), about 475x669 (Duo closed, estimated) and 390x760; grid, cell marks, sonar and foam are drawn inside the water shader. Drive it with `window.__sea` (`setManual`, `step`, `draw`, `think`, `applyFast`) and check how long the player waits during the enemy's turn. User's rules: missiles unlimited, jets (4 cells in a row) and sonar (6x6) five times per battle, torpedo three times and it hits everything along its line. Speed check: `drawn frame + readPixels` with a seeded Math.random, old against new, plus a pixel comparison. Each half is drawn into the corner of one fixed render target and then through a film pass, so quality steps never re-allocate; `pace` undoes a step that did not help (low power mode is held at 30). Poly Haven is blocked in the sandbox, but the official three.js repo on raw.githubusercontent.com has some of its CC0 skies.

10. **[2026-12-29] Naval raid (`public/naval-raid`, plain modules: world, ships, missions, audio, game)**
   Do instead: run whole missions with the check pilot (`window.__raid`: `setManual`, `auto`, `skill`, `god`, `begin`, `advance`, `draw`), one mission per process, and check win/loss per level; aim for normal = wins with 40-90% armour, top level = mostly losses. Also end the battle by force while the boat or the squad is out: `step` is null there and that crashed once. Bake order: `layout()` runs before `buildLand()`, so it must not use the current map. Picture (2027-01-01): `grade` per hour and weather, `COAT`/`SHAPE` on the steel, `shaded()` bakes contact shade per vessel; wet decks glare easily at night, so keep their roughness at .44 or more and count pixels over 200 on the deck. Land: `ridge`/`erode` reshape only what lies over 560 m inland and the islands, so targets, beaches and balance stay; `air()` and `shade()` (baked hill shadows in the height map's green channel, drifting clouds) are shared by sea, land and steel. The user wants no bloom, motion blur or flashes from the "10 prompts" PDF.

## Israeli TV site
1. **[2027-01-02] The live TV site (https://israel-tv.pages.dev) is `tv/` on branch `claude/philadelphia-attractions-site-2xdu49`, not on the default branch or `claude/israel-tv-multiview`**
   Do instead: edit and push there (Cloudflare deploys it). Test in Playwright against the real streams with the page served at the real origin, and check that `currentTime` advances and that media playlists (not only the master) answer 200 and move. Channel 13 allows CORS only to its own site, so it must use the browser's native HLS; Kan redirects to numbered Bezeq nodes; Knesset and Channel 16 show a still slide on Shabbat; Red Bull TV's open stream is dead. Keshet 12's player hits a bot check in the sandbox, so only the user can confirm it. Use only the broadcasters' own streams, not the FreeTV (`cdn-redge.media/.../freetv`) ones.

## User Directives
1. **[2026-12-27] No glare or flashes in games: the user could not see Galaxy Race through bloom, white screen flashes and pulsing lights**
   Do instead: no bloom, no full-screen flash, no blinking; solid colours, soft transitions, and measure brightness jumps between frames.
