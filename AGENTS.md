# RPG Project Agent Instructions

For gameplay, engine code, design, playtesting, and publishing, load the `router` skill first and follow the skill it points to.
For generating, keying, animating, or exporting 2D sprites, sprite sets, and painted maps, use Agent Sprite Forge (`generate2dsprite`, `video2dsprite`, `generate2dmap`) and record outputs in `asset-manifest.json`.

## Folder Conventions

- `src/` — game source code and scenes.
- `assets/` — approved final sprites, tilesets, maps, and audio shipped with the game.
- `forge-work/` — temporary staging folder for Agent Sprite Forge working runs (ignored by Git).
- `docs/` — design notes, `asset-manifest.json`, and playtest reports.
- `.agents/skills/` — installed project-local skills (17 tailored skills from Awesome GameDev Agent Skills plus all 5 Agent Sprite Forge skills).
