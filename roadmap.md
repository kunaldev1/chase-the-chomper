# Chase The Chomper roadmap

Status labels: NOT STARTED, IN PROGRESS, IMPLEMENTED, TESTED, VERIFIED IN BROWSER, BLOCKED, DEFERRED.
Updated December 5, 2026.

## Phase 1: stabilize Endless Chase (IN PROGRESS)

| Item                                       | Status              | Note                                                                  |
| ------------------------------------------ | ------------------- | --------------------------------------------------------------------- |
| Low frame rate collisions                  | TESTED              |                                                                       |
| Avoided obstacles and lane dodges          | TESTED              |                                                                       |
| Resume blocked behind open windows         | IMPLEMENTED         | No automated test                                                     |
| Records saved on quit and restart          | TESTED              | Closing the tab mid-run is not recorded                               |
| Hit-free route at top speed                | TESTED              | Search with perfect foresight; says nothing about human reaction time |
| Coin crediting, upgrades, persistence      | IMPLEMENTED         | Partly covered by tests                                               |
| Shop, inventory, records, settings screens | IMPLEMENTED         | Full flow not checked item by item                                    |
| Capture sequence and audio                 | IMPLEMENTED         |                                                                       |
| Phone controls and sound                   | VERIFIED IN BROWSER | Reported fine by playtesters                                          |
| Lag on some devices                        | IMPLEMENTED         | Smoother entity motion and adaptive resolution; needs retest          |
| Playtest with friends                      | IN PROGRESS         | Runs of about a minute or more; lag reported                          |
| Lint warnings and large bundle size        | NOT STARTED         |                                                                       |

Phase 1 closes when the phone check and playtest are done and no critical defects remain.

## Escape Hunt prototype (IN PROGRESS)

| Item                                                    | Status      | Note                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Match rules and room messages (`src/escape`)            | TESTED      |                                                                                                                                                                                                                                                                                                                                                                                        |
| Cloudflare server (`server/`)                           | IMPLEMENTED | Not yet run or deployed                                                                                                                                                                                                                                                                                                                                                                |
| Game screen, controls and minimap (`src/escape/client`) | IMPLEMENTED | Needs a playtest                                                                                                                                                                                                                                                                                                                                                                       |
| 3D temple scene (`src/escape/client/world`)             | IMPLEMENTED | First-person camera, 128x96 domed arena with red and blue torches, 4 towers (2 inside a barn and a garage), 11 buildings with chests, tower sabotage, skill checks, blackouts, monster rage, doors, stones, traps, coins, adrenaline, footsteps and heartbeat, red-sky chase and cutscene, chest loot bursts, rebindable keys. Not yet seen running; needs a look on desktop and phone |
| Solid pillars, rocks and altar (server collisions)      | TESTED      |                                                                                                                                                                                                                                                                                                                                                                                        |
| Player profile (`src/account`)                          | TESTED      | Name, optional gender, level, titles, saved in the browser                                                                                                                                                                                                                                                                                                                             |
| Server deployment                                       | NOT STARTED |                                                                                                                                                                                                                                                                                                                                                                                        |

Scope:

Guest names, private room codes, 3-6 players, one small map, one objective, rescue, escape and two
monster abilities, with a server that decides roles, captures and results. Accounts, cosmetics and
public matchmaking come later.
