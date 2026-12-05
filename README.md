# Chase The Chomper

Build a complete, playable browser-based 3D endless runner called "3D Monster Chase". Use Three.js (React Three Fiber is acceptable if supported) with TypeScript. This must be a real playable 3D game, not a static landing page or mockup.

CORE GAMEPLAY
- Third-person endless runner with three lanes and automatic forward movement.
- Controls: A/Left = lane left, D/Right = lane right, Space/Up = jump, S/Down = slide. Support mobile swipe gestures and visible touch controls.
- Smooth lane transitions, jump arc, slide duration, responsive camera-follow, and collision detection.
- Procedurally recycle track segments and spawn varied obstacle patterns indefinitely. Include barriers, rocks, fallen logs, gaps, overhead hazards, moving hazards, and fire traps. Ensure patterns remain fair and avoid impossible combinations.
- Collectible coins and power-ups: temporary invincibility, monster slowdown/repellent, magnet, and score multiplier. Show timers/indicators and implement actual effects.
- Score and distance increase over time; speed and obstacle density rise gradually.

MONSTER PURSUIT — SIGNATURE MECHANIC
- An original, intimidating 3D monster visibly runs behind the player. Create it procedurally from geometry if custom models are unavailable; use glowing eyes, imposing silhouette, animated limbs/body, and menace. Do not rely on missing external assets.
- Maintain a MonsterDistance/chase-pressure value. Correct play preserves or slightly increases the gap; collisions and missed actions sharply reduce it; consecutive mistakes compound. Successful clean sequences slowly restore a little distance. The monster must move smoothly, never teleport.
- Show a clear proximity meter with safe / warning / critical states. As it closes in, intensify growls (Web Audio generated sound is fine), heartbeat/warning effects, red vignette, and camera shake.
- At zero distance, freeze gameplay and show a brief monster capture/game-over sequence. Add a restart action.

VISUAL DESIGN
- Visually compelling stylized 3D atmosphere: abandoned temple/overgrown jungle at night, atmospheric fog, moonlight, torches, ruins, track detail, particles, and strong depth cues. Use original procedural geometry/materials rather than copyrighted Subway Surfers or Temple Run assets.
- One polished primary environment is required and must work; additional biomes can be represented as later unlocks/placeholders only after the core loop is complete.
- Add an engaging title/start screen, pause/resume, settings for sound, HUD (score, distance, coins, speed, monster distance, active powerups), and game-over screen with run stats and retry.
- Use good typography, consistent UI styling, responsive layout, and touch-friendly controls.

TECHNICAL QUALITY
- Implement working game logic, not decorative buttons. Keep React/UI separate from game simulation where practical. Use clean, modular TypeScript components/hooks.
- Avoid unnecessary backend/database; save best score and settings locally.
- Optimize rendering and memory: reuse/recycle track segments and obstacles, cap particle counts, clean up listeners/animation loops, and handle resize/visibility changes.
- Include a short in-game controls/help overlay.
- Test the full flow: start, movement, jump, slide, lane changes, collecting items, collisions, monster getting closer, capture, game over, restart, pause/resume, and mobile touch.
- If some advanced feature cannot be implemented robustly in one pass, prioritize a reliably playable core loop and clearly label any nonfunctional future feature rather than pretending it works.

Deliver the complete implementation in the Lovable project preview. Do not stop after scaffolding or a visual mockup.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://chase-the-chomper.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/40399df9-17d5-461c-89a9-028ec97b71ac).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
