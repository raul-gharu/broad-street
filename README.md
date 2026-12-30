# BROAD STREET — Birmingham 2.5D Beat 'Em Up (3-Level Demo)

A modern-era 2.5D side-scrolling belt-scroller beat 'em up (Streets of Rage meets John Wick) set across three recognisable Birmingham, UK landmarks, built with **Phaser 4.3 + TypeScript + Vite** and **Agent Sprite Forge Hi-Bit** pixel art.

Play live on GitHub Pages: **[https://raul-gharu.github.io/broad-street-neon/](https://raul-gharu.github.io/broad-street-neon/)**

Repository: **[https://github.com/raul-gharu/broad-street-neon](https://github.com/raul-gharu/broad-street-neon)**

## Features

- **3-Discipline Martial Arts + Situational Gun-Fu:**
  - **Kickboxing (`J` / `Z`):** Lead Jab, Straight Cross, Heavy Hook, Launching Uppercut.
  - **Muay Thai (`K` / `X` at close quarters & Light-to-Heavy mix):** Stepping Elbow, Clinch Knee, Low Shin Kick, Clinch Shoulder Throw (`Back + K` up close).
  - **Taekwondo (`K` / `X` & Aerial):** High Roundhouse Kick, Spinning Back Kick, Flying Jump Kick (`Space` + `J`/`K`).
  - **Situational Gun-Fu (`L` / `C` when armed):** Tactical 9mm sidearm pickups placed before designated armed waves, featuring ranged shots with brass casings and automatic close-range Gun-Fu finishers.
- **Dynamic 4-Tier Blood-Reactive Cream Suit:** Progresses live across a stage (Tier 0 Pristine Cream -> Tier 1 Crimson Cuffs -> Tier 2 Combat Splatter -> Tier 3 Crimson-Streaked) on both the in-game sprite and HUD portrait, resetting cleanly at the start of the next stage.
- **Adrenaline / Focus Gauge (`E` / `Q`):** Fills via strikes and combo streaks; grants increased damage, high critical-hit chance with golden-crimson crit flashes, speed-trail afterimages, and a heightened colour-grade pulse.
- **3 Iconic Birmingham Stages & End Bosses:**
  1. **Handsworth Park (Late Golden Hour):** Grove Lane Gates -> Broad Walk & Boating Lake -> Fountain Canopy Gun-Fu -> Grade II Victorian Bandstand vs Gareth "Iron" Vance.
  2. **The Bullring (Rain-Slicked Dusk):** West Mall & The Guardian Bull -> SkyPlane & Rotunda -> Parametric Bridge Gun-Fu -> St Martin's Square & Selfridges vs Kira "Cobalt" Shaw.
  3. **Digbeth (Gritty Midnight):** Bordesley Viaduct & Canal Bridge -> Floodgate & Gibb Street Murals -> Viaduct Killbox Gun-Fu -> Custard Factory Courtyard vs Marcus Vane.
- **Desktop + Mobile Touch Ready:** Fixed 60 FPS gameplay loop, keyboard controls, auto-detected/toggleable responsive virtual thumbstick + action buttons, procedural Web Audio stage soundtracks & SFX, and Capacitor-friendly static Vite build (`base: './'`).

## Controls

| Action | Desktop | Mobile Touch |
| :----- | :------ | :----------- |
| Move (2.5D X/Y street lane) | `WASD` / `Arrow Keys` | Left Virtual Thumbstick |
| Light Attack (Kickboxing / Close Elbow) | `J` / `Z` | `PUNCH` |
| Heavy Attack (Muay Thai / Taekwondo) | `K` / `X` | `KICK` |
| Gun-Fu / Shoot (when armed) | `L` / `C` | `GUN` |
| Jump (+ `J`/`K` for Flying Jump Kick) | `Space` | `JUMP` |
| Dodge / Dash (i-frames) | `Shift` | `DASH` |
| Activate Adrenaline / Focus | `E` / `Q` | `FOCUS` |
| Pause / Accessibility Options | `P` / `Esc` | `PAUSE` HUD button |

## Local Development

```bash
npm install
npm run dev
npm run test:rules
npm run build
```
