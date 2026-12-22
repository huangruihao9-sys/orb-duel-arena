# Stage 1 Architecture Foundation Plan

> Status: **Finalized** (incorporating all Phase 1 coordinator cross-audit rulings)
> Baseline: `v0.1.0-baseline` (`7ce5330`)
> Target Milestone: `v0.2.0-foundation`

## 1. Architectural Objectives

Refactor **小球对决 · ORB DUEL** from a singleton-coupled browser prototype (`game`, `withGame()`, `withCanvas()`) into a strict, layered, deterministic simulation + thin presentation architecture while preserving 100% gameplay and visual equivalence with `v0.1.0-baseline` and maintaining **zero external runtime or dev dependencies** (native Node `>= 20` and browser ESM only).

---

## 2. Layered Directory Layout

```text
src/
├── config/                    # Pure static data & balance tables (no DOM, no palette derivation)
│   ├── catalog.js             # 25-role definitions (key, name, hp, base color, specialty, description, mirrorTag)
│   ├── constants.js           # Arena bounds, physics constants (R = 28, TICK_HZ = 120, dt = 1/120)
│   └── balance.js             # Role tuning constants (e.g. shieldGain, shieldMax, bashBase, shatter)
├── protocol/                  # Pure serializable contracts shared by Engine & Client
│   ├── events.js              # Canonical lowercase snake_case event type constants & payload schemas
│   └── snapshot.js            # MatchSnapshot shape definitions & serialization invariants
├── engine/                    # Deterministic headless simulation (zero DOM/Canvas, zero Math.random)
│   ├── MatchEngine.js         # Public engine facade: step(), snapshot(), drainEvents(), reset()
│   ├── rng.js                 # Deterministic PRNG (Mulberry32 / Xorshift) & ScriptedRng
│   ├── state.js               # Pure MatchState factory (no module-level singleton)
│   ├── rules/                 # Core combat, damage, shield, CC, collision & victory rules
│   ├── pipeline/              # Fixed-step tick orchestrator (step.js, movement, collisions, cleanup)
│   ├── roles/                 # 25 unified RolePlugin modules (1 file per roleKey + index.js registry)
│   └── scenarios/             # Public deterministic demo/preview scenarios (uses ScriptedRng, no preview flag)
├── client/                    # Browser presentation, input, audio & VFX
│   ├── design/                # palette.js (WCAG contrast & auto-ink derivation), motion/visual flags
│   ├── runtime/               # RAF loop, play/pause/rate controller, multi-instance host (arena + preview)
│   ├── vfx/                   # Pooled particles, floating labels, isolated client vfxRng
│   ├── audio/                 # WebAudio synthesizer driven strictly by protocol events
│   ├── feedback/              # Screen shake & haptics driven strictly by protocol events
│   ├── render/                # Unified 8-layer Canvas pipeline, sprite/gradient caches, portraits
│   ├── roles/                 # 25 client role art/telemetry formatters mirroring src/engine/roles/<roleKey>.js
│   └── ui/                    # DOM bindings, HUD renderer, picker modal, rules dialog, keyboard shortcuts
└── main.js                    # Thin browser composition root
```

---

## 3. Machine-Enforced Unidirectional Dependency Rules

Boundaries are enforced on every commit and CI run via `npm run check:deps` (`tools/check-deps.js`):

| Layer | Allowed Internal Imports | Forbidden Imports | Forbidden Globals / APIs |
| --- | --- | --- | --- |
| `src/config/**` | `src/config/**` | `src/engine/**`, `src/client/**` | `window`, `document`, `navigator`, `AudioContext`, `webkitAudioContext`, `CanvasRenderingContext2D`, `requestAnimationFrame` |
| `src/protocol/**` | `src/config/**`, `src/protocol/**` | `src/engine/**`, `src/client/**` | Same browser globals as above |
| `src/engine/**` | `src/config/**`, `src/protocol/**`, `src/engine/**` | `src/client/**` | Same browser globals + `Math.random(` |
| `src/client/**` | `src/config/**`, `src/protocol/**`, `src/client/**`, **`src/engine/MatchEngine.js`**, **`src/engine/scenarios/**`** | Internal engine modules (`src/engine/pipeline/**`, `src/engine/roles/**`, `src/engine/rules/**`, `src/engine/state.js`, `src/engine/rng.js`) | None (browser runtime) |

```text
src/config  <──  src/protocol  <──  src/engine (public: MatchEngine, scenarios)
    ▲                  ▲                  ▲
    └──────────────────┴──────────────────┴──  src/client  <──  src/main.js
```

---

## 4. Multi-Instance Isolation & Deterministic Simulation

1. **Zero Module Singletons**:
   - Remove global mutable `game`, `withGame()`, and global Canvas binding `withCanvas()`.
   - Every match or skill preview creates an isolated `MatchEngine` instance holding its own `state`, `rng`, entity ID counter, and event queue.
   - Main arena and picker skill-demo canvas run concurrently without state cross-contamination.
2. **Integer Tick Clock (120 Hz)**:
   - `tick` (non-negative integer, incremented by 1 per fixed step at `120 Hz`, `dt = 1 / 120`) is the sole authoritative simulation clock.
   - Derived `elapsed = tick / 120` is read-only metadata.
   - Exact baseline tick timings are preserved: e.g., collision/contact `lock` = `44` ticks, Shield parry window `< 44` ticks (`0.36s`), Fault duration `720` ticks (`6s`), Wind wake readiness `540` ticks (`4.5s`).
3. **Deterministic Injected RNG & Zero `preview` Flags**:
   - All engine randomness flows through an injected RNG (`createRng(seed)` or `ScriptedRng` from `src/engine/rng.js`).
   - Engine code MUST NOT check any `preview` or `isDemo` boolean flag; skill demos achieve deterministic outcomes exclusively by passing a `ScriptedRng` and scenario initial state via `src/engine/scenarios/**`.
   - Purely decorative client VFX randomness (particle scatter, jitter) uses a separate `vfxRng` inside `src/client/vfx/` so client rendering never perturbs engine RNG state.

---

## 5. JSON-Serializable `MatchSnapshot` Contract

`engine.snapshot()` returns a plain, acyclic, JSON-serializable object (`JSON.parse(JSON.stringify(snap))` is lossless). No `Set`, `Map`, functions, class instances, or circular object references are permitted anywhere in the snapshot.

### 5.1 Top-Level Fields
- `tick`: integer simulation tick
- `elapsed`: number (`tick / 120`)
- `width`, `height`: arena logical dimensions
- `mode`: match phase (`'ready' | 'running' | 'paused' | 'ended'`)
- `winnerFactionId`: string | null (`null` on draw or in-progress)
- `winnerBallId`: number | null
- `balls`: `BallSnapshot[]`
- `entities`: `EntityCollectionsSnapshot`

### 5.2 `balls[]` Unified Schema
Every ball uses consistent, non-redundant identifiers (no redundant `teamId`):

```json
{
  "id": 1,
  "slotIndex": 0,
  "roleKey": "sword",
  "factionId": "f0",
  "alive": true,
  "x": 240,
  "y": 260,
  "vx": 180,
  "vy": -120,
  "radius": 28,
  "hp": 105,
  "maxHp": 105,
  "shield": 0,
  "facingAngle": 0.42,
  "status": {
    "frozenTicks": 0,
    "stasisTicks": 0,
    "charmedTicks": 0,
    "charmedById": null,
    "invulnerableTicks": 0,
    "phasedTicks": 0,
    "chillStacks": 0,
    "sparkTicks": 0,
    "plagueTicks": 0
  },
  "roleState": {},
  "telemetry": {
    "kind": "sword",
    "attack": 1,
    "bounces": 0,
    "tier": 0
  }
}
```

- **Language-Agnostic Numeric `telemetry`**: The engine MUST NOT emit localized/Chinese UI strings (such as `"攻 5 · 菜刀"`). Instead, each role emits structured numeric/enum telemetry in `ball.telemetry`, and `src/client/roles/<roleKey>.js` formats display strings for the HUD.

### 5.3 `entities` ID-Referenced Collections
All arena entities live under `snapshot.entities` as flat arrays keyed by entity type:
- `beams[]`: Portal laser beams
- `shards[]`: Frost lances, Mirror shards, Dice projectiles/coins, Split cells, Ghost wisps, etc.
- `wells[]`: Gravity black holes
- `gusts[]`: Wind gusts & Tide waves
- `boulders[]`: Rock falling boulders & Dice bomb dice
- `links[]`: Puppet tethers (includes `tensionRatio` in `[0, 1]` and `targetAId` / `targetBId`)
- `missiles[]`: Homing/boomerang projectiles (Magnet disc, airborne Brew bottles, Hive bees)
- Plus role-owned field primitives (`portals`, `thorns`, `walls`, `flames`, `honey`, `potions`, `mirrors`, `subOrbs`, `faults`, `heartTraps`, `timeMarks`) serialized with flat ID references.

Every entity record MUST carry:
- `eid`: unique monotonically assigned entity ID
- `ownerId`: owning ball `id`
- `ownerSlotIndex`: owning ball `slotIndex`
- `progress`: normalized lifecycle progress in `[0, 1]`
- Entity-specific numeric fields (`x`, `y`, `radius`, `tensionRatio` on `links`, etc.) — strictly zero object references to balls or other entities.

---

## 6. Event Stream Protocol (`src/protocol/events.js`)

Engine ticks append immutable semantic events using **lowercase `snake_case`** `type` names, consumed via `engine.drainEvents()` by Client audio, feedback, VFX, and optional visual hooks.

### 6.1 Core Lifecycle & Combat Events
| Event `type` | Key Payload Fields | Purpose |
| --- | --- | --- |
| `round_start` | `tick`, `ballCount` | Match begins |
| `wall_bounce` | `tick`, `ballId`, `x`, `y`, `normalX`, `normalY` | Arena or builder wall bounce |
| `collision_chip` | `tick`, `aId`, `bId`, `x`, `y`, `damage` | Base 1-HP shield-piercing contact chip |
| `damage` | `tick`, `sourceId`, `targetId`, `amount`, `rawAmount`, `kind`, `x`, `y`, `sourceRoleKey` | HP damage applied |
| `heal` | `tick`, `ballId`, `amount`, `x`, `y`, `sourceKind` | HP restored |
| `shield_block` | `tick`, `targetId`, `sourceId`, `absorbed`, `parried`, `remaining`, `x`, `y` | Damage absorbed by shield |
| `shield_break` | `tick`, `targetId`, `sourceId`, `targetX`, `targetY`, `counterDamage`, `x`, `y` | Shield shattered (carries `targetX`, `targetY` for counter-pulse hook) |
| `trail_reset` | `tick`, `ballId`, `reason` | Non-continuous movement (portal warp, mirror swap, ghost wrap, time rewind) resets motion trail |
| `ball_eliminated` | `tick`, `ballId`, `killerId`, `factionId`, `x`, `y` | Fighter knocked out |
| `match_ended` | `tick`, `winnerFactionId`, `winnerBallId`, `isDraw` | Match concluded |
| `invulnerable_deflect` | `tick`, `targetId`, `sourceId`, `x`, `y` | Hit negated by invulnerability (e.g. Rage undying) |
| `deployable_destroyed` | `tick`, `eid`, `entityKind`, `ownerId`, `destroyerId`, `x`, `y` | Portal/thorn/wall/bee/mirror destroyed |

### 6.2 Role-Specific Semantic Events
Each of the 25 roles emits dedicated `snake_case` events for its signature actions (all defined as frozen constants in `src/protocol/events.js`):
- **Original 13**: `sword_slash`, `sword_tier_up`, `vampire_bite`, `vampire_drain`, `portal_open`, `portal_warp`, `portal_resonate`, `shield_bash`, `garden_seed`, `garden_bloom`, `garden_thorn_hit`, `frost_lance`, `frost_freeze`, `frost_shatter`, `lightning_strike`, `lightning_spark_transfer`, `lightning_spark_detonate`, `charm_cast`, `charm_heartbreak`, `charm_trap_trigger`, `gravity_well_spawn`, `gravity_well_collapse`, `wind_gust_burst`, `rock_drop`, `rock_impact`, `rock_aftershock`, `magnet_launch`, `magnet_lock`, `time_mark`, `time_rewind`.
- **Expansion 12**: `ember_loop_detonate`, `hive_spawn`, `hive_sting`, `mirror_summon`, `mirror_swap`, `mirror_shatter`, `dice_roll`, `dice_jackpot`, `plague_infect`, `plague_mutate`, `tide_wave`, `puppet_link`, `puppet_transfer`, `puppet_snap`, `split_divide`, `split_merge`, `split_succeed`, `rage_charge`, `rage_undying`, `brew_throw`, `brew_mix`, `builder_wall_place`, `builder_wall_shatter`, `builder_siege_detonate`, `ghost_phase`, `ghost_wisp`.

---

## 7. Unified 25-Role `RolePlugin` Registry & Cross-Role Invariants

All 25 roles (13 original: `sword`, `vampire`, `portal`, `shield`, `garden`, `frost`, `lightning`, `charm`, `gravity`, `wind`, `rock`, `magnet`, `time`; 12 expansion: `ember`, `hive`, `mirror`, `dice`, `plague`, `tide`, `puppet`, `split`, `rage`, `brew`, `builder`, `ghost`) implement a single uniform plugin interface in `src/engine/roles/<roleKey>.js`, mirrored by a client renderer/formatter module in `src/client/roles/<roleKey>.js`.

### 7.1 `RolePlugin` Lifecycle Hooks
- `initRoleState(ball, ctx)`: initialize plain serializable `roleState`
- `onTick(ball, ctx)`: cooldown advance, periodic casts, owned entity updates
- `onWallBounce(ball, wall, ctx)`: bounce triggers (Sword stack, Shield gain, Spark detonation, Builder wall bounce)
- `onBallCollision(ball, other, ctx)`: priority melee & contact resolution (Sword first-strike, Vampire bite, Shield bash, Charm heartbreak, Rage claw, Spark/Plague transfer)
- `onBeforeDamage(target, hit, ctx)`: pre-mitigation interceptors (Mirror swap, Rage undying, Shield parry/shred, invulnerability)
- `onAfterDamage(target, hit, ctx)`: post-damage hooks (Split threshold fission, Mirror memory capture, Puppet deferred transfer)
- `onEliminated(ball, ctx)`: succession & cleanup (Split sub-orb succession, owned deployable teardown)
- `getTelemetry(ball, ctx)`: return language-agnostic numeric telemetry object

### 7.2 Preserved Cross-Role Edge Cases (Mandatory Invariants)
1. **Brew `stasis` vs. Frost `frozen` Separation**:
   - Alchemy blue+gold mixture applies `status.stasisTicks` (root/freeze immobilize), kept strictly distinct from Frost's `status.frozenTicks` hard-CC so Brew root does not falsely trigger Frost's 31+7 shatter damage or Gravity's thaw cooldown acceleration.
2. **Split Succession Preserves Attached Statuses**:
   - When Split's main body falls and an active sub-orb succeeds it (`split_succeed`), active attached statuses (`sparkTicks`, `plagueTicks`, `timeMark`, `chillStacks`, etc.) transfer cleanly to the succeeding body rather than vanishing.
3. **Sword T1 Shield Shred Bypasses Parry/Counter**:
   - Sword tier 1 (`>= 5` wall bounces, cleaver) strips up to 4 shield directly before normal damage resolution, bypassing Shield's `< 44`-tick parry reduction and shatter counter-pulse.
4. **Mirror 5-Tag Reflection Buckets**:
   - `src/config/catalog.js` declares a `mirrorTag` bucket on every role/skill (one of the 5 reflection categories) so Mirror's reflection behavior is data-driven rather than hardcoded by numeric role index.
5. **Puppet Deferred Non-Recursive Transfers**:
   - Puppet damage propagation is queued as a deferred pass flagged `isTransferred: true`; transferred damage NEVER re-triggers Puppet links, preventing infinite feedback loops in multi-Puppet matches.
6. **`factionId` Targeting & Victory Abstraction**:
   - Enemy targeting, AoE hits, and victory checks compare `a.factionId !== b.factionId`.
   - Standard 2–8 ball FFA assigns unique per-slot `factionId` (`'f0'`, `'f1'`, ...), preserving 100% FFA behavior while enabling future team modes without refactoring any role plugin.

---

## 8. 4-Layer Equivalence & Regression Verification Plan

| Layer | Scope | Pass Criteria |
| --- | --- | --- |
| **L1: Migrated Baseline + Gate Suite** | All 17 original tests (`battle.test.js`, `expansion.test.js`, `ui.test.js`) + `serve.test.js` + `check-deps.test.js` + `check:syntax` + `check:deps` | 100% pass on Node 20 & 22 CI |
| **L2: Engine Invariants** | Same-seed bit-identical replay, `JSON.parse(JSON.stringify(snapshot))` round-trip, concurrent multi-instance isolation (zero state leak), zero `preview` branches | 0 diffs across repeated runs; 0 cross-instance contamination |
| **L3: 25-Role Counterplay Matrix** | Targeted unit tests for all 25 roles & every cross-role invariant (Brew stasis vs Frost frozen, Split status succession, Sword T1 shred bypass, Mirror 5-tag buckets, Puppet non-recursion, Builder wall Sword stacks, `factionId` FFA/team targeting) | 100% pass across all 25 roles |
| **L4: Statistical Equivalence & Live QA** | Seeded tournament batch comparing win-rates & match durations against `v0.1.0-baseline`, plus 5-viewport live browser QA (`docs/design/01-design-system.md`) | Within statistical equivalence band; 0 visual regressions; 0 console errors |
