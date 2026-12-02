# Cozinha Maluca 3D

A 3D browser game where you run a restaurant floor and kitchen: take orders from customers, cook and
assemble burgers in the right order, and serve the right table before patience runs out.

Built with TypeScript, Three.js (WebGPU with WebGL2 fallback) and Vite.

## Gameplay

1. A customer sits down and shows a **❗** bubble. Walk to the table and press **E** to take the order.
2. Grab ingredients from the crates on the back counter.
3. **Patty** goes on the grill, **cheese** and **lettuce** on the cutting board. Do not let the patty burn!
4. Stack ready ingredients on the plate at the service counter. **Stack order matters.**
5. Pick up the plate and deliver it to the right table.

Quick deliveries earn tips, consecutive correct orders build a combo multiplier, and every 3 deliveries
the restaurant moves to a new phase (more customers, new recipes, less patience). Lose all 3 lives
(angry customers) or run out of time and the shift ends. Reach 500 / 900 / 1400 points for 1–3 stars.

## Controls

| Input            | Action                                                    |
| ---------------- | --------------------------------------------------------- |
| W A S D / Arrows | Move                                                      |
| Mouse            | Turn and **aim**: the highlighted target is what `E` uses |
| Shift            | Sprint (limited stamina)                                  |
| E                | Interact with the aimed crate, station, plate or customer |
| Q                | Drop whatever you are carrying                            |
| M                | Mute / unmute                                             |
| Esc              | Pause                                                     |

Desktop only (keyboard and mouse with pointer lock).

## Getting started

Requires Node.js 22+.

```bash
npm install
npm run dev        # http://localhost:5173
npm run dev:host   # same, exposed on the local network
```

Append `?debug` to the URL to show the FPS counter.

## Scripts

| Script                            | Purpose                     |
| --------------------------------- | --------------------------- |
| `npm run build`                   | Type-check and build `dist` |
| `npm test`                        | Unit tests (Vitest)         |
| `npm run lint`                    | ESLint                      |
| `npm run format` / `format:check` | Prettier                    |

CI runs lint, format check, tests and build on every push and pull request; `main` is deployed to
GitHub Pages by `.github/workflows/pages.yml` (enable Pages with the "GitHub Actions" source).

## Project structure

```
src/
  logic/       Pure game rules, no Three.js: recipes, cooking, restaurant, interactions (tested)
  game/        Game loop, player, input
  view/        Three.js scene: world layout, meshes, camera rig, particles, renderer
  characters/  Customer visuals and walking
  audio/       Procedural Web Audio sound effects and music (no asset files)
  ui/          HUD (all DOM access)
```

## Roadmap

- Gamepad support and key remapping
- Screenshots / GIF and a hosted demo
- More recipes, stations (fryer, drinks) and layout changes per phase
