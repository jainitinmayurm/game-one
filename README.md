# 🔴 Bounce Retro Revival

> A client-only **6-stage HTML5 Canvas + Web Audio revival** of the classic Nokia *Bounce* red ball game — featuring tile-scaled fixed-timestep physics, material transformations, a shareable `?map=` Level Editor, and responsive desktop + mobile landscape controls.

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?style=flat-square&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-4.x-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Canvas2D](https://img.shields.io/badge/Canvas_2D-60Hz_Fixed_Physics-EF4444?style=flat-square)
![License](https://img.shields.io/badge/License-GPL--3.0-green?style=flat-square)

---

## ✨ Highlights

- **Calibrated 60 Hz Physics Engine (`FIXED_DT = 1/60`):** Sub-stepped circle-vs-AABB resolution with `100 ms` coyote time, `120 ms` jump buffering, variable jump height, and elastic chain-bouncing (`44 px` base tile scale).
- **Zero External Media Assets:** All sprites, glow effects, particles, and retro SFX are synthesized procedurally via Canvas 2D and the Web Audio API.
- **Playable Anywhere:** Desktop keyboard controls plus responsive landscape touch controls (`Roll`, `Deflate`, `Bounce`), unlockable ball skins, and persistent local best runs.
- **Built-in Level Editor & URL Sharing:** Paint, playtest, and share custom maps encoded straight into `?map=...` query strings with no backend required.

---

## 🚀 Quick Start

```bash
npm install
npm run dev        # Start Vite dev server
```

### Build & Campaign Verification

```bash
npm run build                  # Type-check (tsc) + production bundle -> dist/
node scripts/verify-levels.ts  # Geometry & two-way BFS reachability check (Stages 01–06)
```

<details>
<summary><strong>☁️ Optional: Deploy Static Build to Firebase Hosting</strong></summary>

`firebase.json` is preconfigured for `dist/` with SPA rewrites:

```bash
npm run build
npx firebase-tools deploy
```

</details>

---

## 🎮 Controls

| Action | Desktop | Mobile Landscape |
| :--- | :--- | :--- |
| **Roll Left / Right** | `←` `→` or `A` `D` | On-screen `LEFT` / `RIGHT` |
| **Bounce / Jump** | `↑` / `W` / `Space` (hold for higher apex) | On-screen `BOUNCE` |
| **Dive / Fly Down** | `↓` / `S` | — |
| **Deflate (Big → Normal)** | `Shift` or pass through `-` tile | On-screen `DEFLATE` |
| **Pause / Restart** | `P` / `Esc` · `R` | HUD Pause button |

<details>
<summary><strong>🧪 Material Forms & Physics Matrix</strong></summary>

| Form | Gravity | Standard Jump | Chain / Spring | Special Behavior |
| :--- | :--- | :--- | :--- | :--- |
| **Rubber** *(Default)* | `1.0×` | `3.8` tiles | `4.2` / `6.5` tiles | Balanced bounce; gentle rise in water |
| **Stone** | `1.35×` | `2.4` tiles | `2.65` / `3.8` tiles | Immune to wind (`0×`), sinks in water, **smashes Cracked Bricks & triggers Heavy Plates** |
| **Air (Beach)** | `0.62×` | `4.4` tiles | `4.85` / `6.5` tiles | Amplified wind lift (`1.85×`) & strong water launch (`4.6` tiles) |

</details>

---

## 🗺️ 6-Stage Campaign

| Stage | Title | Focus & Mechanics |
| :---: | :--- | :--- |
| **01** | **Brick Corridor** | Classic platforming, hoops, spikes, inflators/deflators, checkpoints |
| **02** | **Spring Tower** | Vertical climbs, Blue Springs (`B`), Crumbling bricks (`M`), `1`-tile deflate exit tunnel |
| **03** | **Sunken Vault** | Buoyancy puzzles, Stone vs. Rubber form switching, cracked-brick vaults (`K`) |
| **04** | **Spider Factory** | Patrolling spiders, speed pads (`<`/`>`), precision timing |
| **05** | **Wind & Switches** | Up/side wind fans, timed wall buttons, channel-linked (`CH1`/`CH2`) laser gates & moving platforms |
| **06** | **Grand Gauntlet** | Multi-form routing combining water vaults, fans, patrolling hazards, and dual-channel gates |

---

## 🛠️ Level Editor & Secret Dev Mode

<details>
<summary><strong>🎨 Level Editor & Shareable <code>?map=</code> URLs</strong></summary>

- Open **Level Editor** from the main menu to paint on grids from `16×10` up to `64×28` (default `32×14`).
- **Left-click / drag** to place tiles (`Brick`, `Platform`, `Cracked`, `Crumble`, `Spring`, `Spikes`, `Water`, `Inflate/Deflate`, `Speed Pads`, `Wind Fans`, `Hoops`, `Checkpoint`, `Spawn`, `Exit`, and `Rubber`/`Stone`/`Air` totems); **right-click** to erase.
- Hit **Test Play** to jump straight into your stage, or **Copy Share URL** to encode the map into a compact Base64URL `?map=` link.

</details>

<details>
<summary><strong>🕶️ Hidden God Mode (<code>nitin</code>)</strong></summary>

During active gameplay, type **`nitin`** on your keyboard to toggle the draggable **God Mode** panel:

- Toggle **Fly Mode**, **No-Clip**, **Invincible**, and **Grid/Hitbox Overlay**
- Switch material (`RUBBER` / `STONE` / `AIR`) and size (`NORMAL` / `BIG`) on demand
- Tune live **Jump**, **Gravity**, and **Speed** multipliers
- **Stage Warp (01–06)**, **Collect All Hoops**, `LIVES = 99`, and **Unlock All Stages & Skins**

</details>

---

## 🧱 Architecture

```mermaid
flowchart LR
  Input[Keyboard & Touch] --> Loop[60 Hz Fixed Loop\nsrc/main.ts]
  Loop --> Physics[Sub-Stepped Physics\nsrc/game/physics.ts]
  Physics --> Stages[6-Stage Maps & Entities\nsrc/game/levels.ts]
  Physics --> Render[Canvas 2D + VFX\nsrc/game/renderer.ts · vfx.ts]
  Physics --> Audio[Web Audio Synth\nsrc/audio/sfx.ts]
  UI[Menus · Skins · Dev Panel\nsrc/ui/] --> Loop
  Editor[Level Editor & Base64URL Codec\nsrc/editor/] --> Loop
```

<details>
<summary><strong>📁 Project Structure</strong></summary>

```text
├── index.html               # App shell & inline SVG icon
├── scripts/
│   └── verify-levels.ts     # Geometry & two-way BFS soft-lock verifier
└── src/
    ├── main.ts              # Game loop, view router, input & ?map= loader
    ├── audio/sfx.ts         # Procedural Web Audio synthesizer
    ├── editor/
    │   ├── codec.ts         # Map <-> Base64URL (?map=) encoder/decoder
    │   └── editor.ts        # Canvas tile painter UI
    ├── game/
    │   ├── constants.ts     # Tile scale & Rubber/Stone/Air profiles
    │   ├── levels.ts        # 6 handcrafted stages + switches/gates/platforms
    │   ├── physics.ts       # Fixed-timestep collision & entity state machine
    │   ├── renderer.ts      # Procedural Canvas 2D renderer
    │   ├── types.ts         # Shared game/HUD/editor types
    │   └── vfx.ts           # Screen shake, pop & sparkle particles
    ├── state/storage.ts     # LocalStorage saves, scores & skin unlocks
    └── ui/
        ├── devPanel.ts      # Secret "nitin" God Mode panel
        ├── graphics.ts      # Inline SVG previews & UI emblems
        └── screens.ts       # Main menu, stage select, HUD & modals
```

</details>

---

## 📄 License

Licensed under the **GNU General Public License v3.0** — see [LICENSE](./LICENSE).
