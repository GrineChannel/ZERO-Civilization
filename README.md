# ZERO: Civilization

Minecraft Bedrock behavior pack for Android. Development prototype; an Android in-game acceptance test is still required.

## Declared compatibility

- Pack version: 0.1.0.
- Manifest minimum engine: 1.21.50.
- Script dependency: `@minecraft/server` **1.16.0** (stable, not beta).
- Script entry: `scripts/main.js`.
- These are manifest declarations, not confirmation that every API has been tested on every game version. Do not substitute the RPG project's beta dependency automatically.

The stable API 1.16.0 maps to Bedrock 1.21.50 in the [official version table](https://learn.microsoft.com/en-us/minecraft/creator/documents/scripting/versioning). Bedrock 1.21.43 is below this pack\'s declared minimum; the separate RPG beta configuration does not establish Civilization compatibility.

## Android installation and first construction

1. Package the repository contents as a ZIP with `manifest.json` at its root, then rename it to `.mcpack`.
2. Open it with Minecraft and activate ZERO Civilization under the world's behavior packs.
3. Use a disposable test world first. Enable the Content Log when diagnosing script errors.
4. Send `!civ start` once for starter materials, then `!civ recruit` to recruit a virtual builder.
5. Choose an open site and send `!civ build hut`. The anchor is player block position plus 3 on X and Z, minus 1 on Y.
6. Use `!civ jobs`, `!civ crew`, and `!civ stock` to inspect progress.

The hut occupies 5 × 5 × 5 blocks and contains 95 block placements. Builders are currently virtual records; physical NPC navigation is not implemented.

## Construction recovery

- `!civ jobs` lists job IDs, progress, obstruction coordinates and temporary block-access diagnostics.
- Remove an obstruction, then use `!civ resume <job-id>` for your blocked job. Resuming preserves progress and does not charge materials again.
- Temporary block-access waits retry automatically. Approach the site and check world bounds.
- `!civ clearjobs` removes only your completed queue records. Placed blocks remain.
- The queue limit is 30 records shared by the world.
- A pending-operation journal reconciles interrupted material charges before subsequent queue or material access. Invalid stored data stops recovery instead of being silently replaced.

## Android acceptance checklist

- Import and activate the pack without dependency or script-entry errors.
- Complete a hut; verify stock, builder energy, progress and completed status.
- Obstruct the next placement; inspect the reason, remove the obstacle and resume.
- Leave and revisit the site; verify temporary access waits recover.
- Reload the world during construction; verify stock and progress remain consistent.
- Test near both vertical boundaries: the entire hut must fit before materials are charged.
- With two players, verify ownership of jobs, crews, resume and cleanup.
- Inspect the Content Log after every scenario.

Programmatic checks use simulated Minecraft APIs. They do not replace these in-game tests or establish Android performance.

## Exact 1.16.0 definition audit (2026-12-21)

Inspected the published [@minecraft/server 1.16.0 type archive](https://registry.npmjs.org/@minecraft/server/-/server-1.16.0.tgz), not the latest API documentation.

Confirmed declarations: Dimension.heightRange, Block.isLiquid, Block.setType, World.getDynamicProperty and World.setDynamicProperty (optional value allows deletion).

**Command compatibility blocker:** the archive contains a chatSend usage example in a comment, but does not declare ChatSend events or a chatSend member on WorldBeforeEvents. The current scripts/main.js subscribes to world.beforeEvents.chatSend. Therefore stable 1.16.0 compatibility of the command entry point is not established and must be fixed before claiming a playable stable build. Raising min_engine_version alone does not resolve this.

Next implementation: provide a command entry point supported by the selected stable API, preserving command handlers and player ownership. Do not silently switch to a beta dependency. No Android runtime validation was performed in this audit.

## Stable command entry point

Use player-issued `/scriptevent zero:civ start`, `/scriptevent zero:civ recruit`, `/scriptevent zero:civ build hut` and `/scriptevent zero:civ jobs`. Every existing `!civ <arguments>` handler is available as `/scriptevent zero:civ <arguments>`. The slash command requires Minecraft command permission/cheats. Events without a player source are ignored. Chat shortcuts are registered only when that optional event exists. This resolves the unguarded chat subscription identified in the audit above; in-game Android acceptance remains pending.
