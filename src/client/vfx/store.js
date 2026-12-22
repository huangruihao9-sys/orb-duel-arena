// 客户端瞬时 VFX 状态仓库（独立确定性 Mulberry32 PRNG、只读消费协议事件与快照）。
import {
  DEFAULT_ARENA_HEIGHT,
  DEFAULT_ARENA_WIDTH,
  FINISH_DELAY_SEC,
  TICK_HZ,
} from '../../config/constants.js';
import { ROLE_BY_KEY } from '../../config/catalog.js';
import { TRAIL_LENGTH } from '../../config/balance.js';
import { EVENT_TYPES } from '../../protocol/events.js';
import { getRolePalette } from '../design/palette.js';
import { DEFAULT_VISUAL_FLAGS } from '../design/visual-flags.js';

export const MAX_PARTICLES = 240;

const DICE_GLYPHS = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const BREW_INKS = ['#ff5056', '#53aaff', '#ffda58'];
const DEPLOYABLE_COLORS = Object.freeze({
  portal: '#ba77ff',
  thorn: '#63ed91',
  bee: '#ffad18',
  wall: '#3971ff',
  mirror: '#d7f4ff',
});

function createMulberry32(seed = 0x5f3759df) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function accentOf(roleKey) {
  if (!roleKey) return '#ffffff';
  return getRolePalette(roleKey)?.accent ?? ROLE_BY_KEY[roleKey]?.color ?? '#ffffff';
}

function resolveBlastColor(roleKey, variant) {
  if (variant) {
    const v = String(variant).toLowerCase();
    if (v.includes('red') || v.includes('burn') || v.includes('explode')) return BREW_INKS[0];
    if (v.includes('blue') || v.includes('freeze') || v.includes('stasis')) return BREW_INKS[1];
    if (v.includes('gold') || v.includes('extract') || v.includes('siphon')) return BREW_INKS[2];
  }
  return accentOf(roleKey);
}

function buildEchoPath(savedPath, fromX, fromY, toX, toY) {
  if (Array.isArray(savedPath) && savedPath.length >= 2) {
    return [[toX, toY], ...savedPath.slice(1), [fromX, fromY]];
  }
  const steps = 16;
  const path = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    path.push([toX + (fromX - toX) * u, toY + (fromY - toY) * u]);
  }
  return path;
}

export class ClientVfxStore {
  constructor({ seed = 0x5f3759df, visualFlags = DEFAULT_VISUAL_FLAGS } = {}) {
    this._seed = seed;
    this.visualFlags = visualFlags;
    this.reset();
  }

  reset() {
    this._rng = createMulberry32(this._seed);
    this.particles = [];
    this.texts = [];
    this.textSlots = new Map();
    this.swings = [];
    this.arcs = [];
    this.bloomAnims = [];
    this.slashes = [];
    this.rings = [];
    this.echoes = [];
    this.loopFlashes = [];
    this.rays = [];
    this.wallSlams = [];
    this.shatters = [];
    this.shieldEvents = new Map();
    this.jackpots = [];
    this.diceRolls = new Map();
    this.trails = new Map();
    this.hitFlashes = new Map();
    this.shieldBreakBeams = [];
    this.mirrorAfterimages = [];
    this.deflectSparks = [];
    this.shake = 0;
    this.finishTimer = 0;
    this.viewTime = 0;
    this._lastSnapshotTick = -1;
    this._lastVampireReserve = new Map();
    this._markPaths = new Map();
    this._seenHeartTraps = new Set();
  }

  _clearTransient() {
    this.particles.length = 0;
    this.texts.length = 0;
    this.textSlots.clear();
    this.swings.length = 0;
    this.arcs.length = 0;
    this.bloomAnims.length = 0;
    this.slashes.length = 0;
    this.rings.length = 0;
    this.echoes.length = 0;
    this.loopFlashes.length = 0;
    this.rays.length = 0;
    this.wallSlams.length = 0;
    this.shatters.length = 0;
    this.shieldEvents.clear();
    this.jackpots.length = 0;
    this.diceRolls.clear();
    this.trails.clear();
    this.hitFlashes.clear();
    this.shieldBreakBeams.length = 0;
    this.mirrorAfterimages.length = 0;
    this.deflectSparks.length = 0;
    this.shake = 0;
    this.finishTimer = 0;
    this._lastVampireReserve.clear();
    this._markPaths.clear();
    this._seenHeartTraps.clear();
  }

  _ensureShieldState(ballId) {
    let entry = this.shieldEvents.get(ballId);
    if (!entry) {
      entry = { guardAt: -10, blockAt: -10, breakAt: -10, bashAt: -10, bashDir: 0 };
      this.shieldEvents.set(ballId, entry);
    }
    return entry;
  }

  emitParticles(x, y, color, count = 12, priority = 1) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) {
        if (priority <= 0) return;
        const evictIndex = this.particles.findIndex((p) => p.priority < priority);
        if (evictIndex < 0) return;
        this.particles.splice(evictIndex, 1);
      }
      this.particles.push({
        x,
        y,
        vx: this._rng() * 380 - 190,
        vy: this._rng() * 380 - 190,
        color: color || '#ffffff',
        life: 0.28,
        maxLife: 0.28,
        priority,
        size: 2.5,
      });
    }
  }

  emitText(anchor, text, color, snapshot) {
    if (!text) return;
    const x = anchor?.x ?? 0;
    const y = anchor?.y ?? 0;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    const ballId = anchor?.id ?? null;
    let row = 0;
    if (ballId != null) {
      const slot = this.textSlots.get(ballId);
      if (slot && this.viewTime - slot.lastTime < 0.35) {
        row = (slot.row + 1) % 5;
      }
      this.textSlots.set(ballId, { lastTime: this.viewTime, row });
    }

    const width = snapshot?.width ?? DEFAULT_ARENA_WIDTH;
    const side = y < 145 ? 1 : -1;
    const hasSpark = Boolean(anchor?.status?.sparkTicks > 0);
    const baseOffset = hasSpark ? 95 : 48;
    const clampedX = Math.min(width - 40, Math.max(40, x));
    this.texts.push({
      x: clampedX,
      y: y + side * baseOffset + side * row * 25,
      vx: 0,
      vy: side * 48,
      color: color || '#ffffff',
      text: String(text),
      life: 0.7,
      maxLife: 0.7,
    });
  }

  consume(events, snapshot) {
    if (!Array.isArray(events) || events.length === 0) return;

    const ballById = new Map();
    if (Array.isArray(snapshot?.balls)) {
      for (const b of snapshot.balls) ballById.set(b.id, b);
    }

    const contactDamageTicks = new Set();
    for (const e of events) {
      if (e?.type === EVENT_TYPES.DAMAGE && e.kind === 'contact') {
        contactDamageTicks.add(`${e.tick}:${e.targetId}`);
      }
    }

    const anchorOf = (e, ball) => ({
      id: ball?.id ?? e.targetId ?? e.ballId ?? null,
      x: Number.isFinite(e?.x) ? e.x : (ball?.x ?? 0),
      y: Number.isFinite(e?.y) ? e.y : (ball?.y ?? 0),
      status: ball?.status ?? null,
    });

    for (const e of events) {
      if (!e || typeof e.type !== 'string') continue;

      switch (e.type) {
        case EVENT_TYPES.ROUND_START: {
          this._clearTransient();
          break;
        }

        case EVENT_TYPES.WALL_BOUNCE: {
          const count = 5 + (this._rng() < 0.5 ? 0 : 1);
          this.emitParticles(e.x, e.y, accentOf(e.roleKey), count, 0);
          if (e.roleKey === 'shield') {
            this._ensureShieldState(e.ballId).guardAt = this.viewTime;
          }
          break;
        }

        case EVENT_TYPES.COLLISION_CHIP: {
          this.emitParticles(e.x, e.y, '#ffffff', 5, 0);
          if (e.damage > 0) {
            for (const id of [e.aId, e.bId]) {
              if (!contactDamageTicks.has(`${e.tick}:${id}`)) {
                const b = ballById.get(id);
                if (b) this.emitText(b, `−${e.damage}`, '#ffffff', snapshot);
              }
            }
          }
          break;
        }

        case EVENT_TYPES.DAMAGE: {
          const target = ballById.get(e.targetId);
          const src = e.sourceId != null ? ballById.get(e.sourceId) : null;
          let tint = '#ffffff';
          if (e.kind === 'contact') tint = '#ffffff';
          else if (e.kind === 'vampire_drain') tint = '#ff3449';
          else if (e.kind === 'sword_slash' || e.kind === 'sword_wave') tint = '#ffdb39';
          else if (e.sourceRoleKey) tint = accentOf(e.sourceRoleKey);

          const anchor = anchorOf(e, target);
          if (e.amount > 0) {
            this.emitParticles(
              anchor.x,
              anchor.y,
              tint,
              e.kind === 'contact' ? 6 : 12,
              e.amount >= 10 ? 2 : 1,
            );
            this.emitText(anchor, `−${e.amount}`, tint, snapshot);
            if (this.visualFlags?.hitFlash) {
              this.hitFlashes.set(e.targetId, 0.06);
            }
          }
          if (e.kind === 'sword_wave') {
            this.emitText(anchor, '剑气', '#ffdb39', snapshot);
          } else if (e.kind === 'ember_burn') {
            this.emitText(anchor, '灼烧', accentOf('ember'), snapshot);
          } else if (e.kind === 'dice_steal' && src && target) {
            this.rays.push({
              fromId: src.id,
              toId: target.id,
              fromX: src.x,
              fromY: src.y,
              toX: target.x,
              toY: target.y,
              color: '#ff4488',
              t: 0,
              duration: 50 / TICK_HZ,
            });
          }
          break;
        }

        case EVENT_TYPES.HEAL: {
          const ball = ballById.get(e.ballId);
          if (e.amount > 0) {
            const col =
              e.sourceKind === 'garden_thorn'
                ? '#63ed91'
                : e.sourceKind === 'vampire_drain'
                  ? '#52efa4'
                  : '#74ffb5';
            const anchor = anchorOf(e, ball);
            this.emitParticles(anchor.x, anchor.y, col, 8, 1);
            this.emitText(anchor, `+${e.amount}`, col, snapshot);
          }
          break;
        }

        case EVENT_TYPES.SHIELD_BLOCK: {
          const target = ballById.get(e.targetId);
          const anchor = anchorOf(e, target);
          this._ensureShieldState(e.targetId).blockAt = this.viewTime;
          this.emitParticles(anchor.x, anchor.y, '#ff943a', 10, 1);
          if (e.parried > 0) {
            this.emitText(anchor, '格挡', '#ff943a', snapshot);
          }
          if (e.absorbed > 0) {
            this.emitText(anchor, `挡 ${e.absorbed}`, '#ff943a', snapshot);
          }
          break;
        }

        case EVENT_TYPES.SHIELD_BREAK: {
          const target = ballById.get(e.targetId);
          const anchor = anchorOf(e, target);
          this._ensureShieldState(e.targetId).breakAt = this.viewTime;
          this.shatters.push({
            kind: 'shield',
            ballId: e.targetId,
            x: anchor.x,
            y: anchor.y,
            t: 0,
            duration: 0.42,
          });
          this.emitParticles(anchor.x, anchor.y, '#ff943a', 14, 2);
          if (this.visualFlags?.shieldBreakBeam) {
            this.shieldBreakBeams.push({
              fromX: anchor.x,
              fromY: anchor.y,
              toX: e.targetX,
              toY: e.targetY,
              t: 0,
              duration: 0.28,
            });
          }
          break;
        }

        case EVENT_TYPES.TRAIL_RESET: {
          this.trails.delete(e.ballId);
          break;
        }

        case EVENT_TYPES.BALL_ELIMINATED: {
          const ball = ballById.get(e.ballId);
          this.emitParticles(e.x, e.y, ball ? accentOf(ball.roleKey) : '#ffffff', 18, 2);
          this.trails.delete(e.ballId);
          break;
        }

        case EVENT_TYPES.MATCH_ENDED: {
          this.finishTimer = FINISH_DELAY_SEC;
          break;
        }

        case EVENT_TYPES.INVULNERABLE_DEFLECT: {
          if (this.visualFlags?.invulnerableSparks) {
            this.deflectSparks.push({ x: e.x, y: e.y, t: 0, duration: 0.26 });
            this.emitParticles(e.x, e.y, '#ffd888', 8, 1);
          }
          break;
        }

        case EVENT_TYPES.DEPLOYABLE_DESTROYED: {
          const col = DEPLOYABLE_COLORS[e.entityKind] ?? '#ffffff';
          this.emitParticles(e.x, e.y, col, 8, 1);
          if (e.entityKind === 'bee') {
            this.emitText({ x: e.x, y: e.y }, '撞散', accentOf('hive'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.SWORD_SLASH: {
          this.swings.push({
            ballId: e.ballId,
            x: e.x,
            y: e.y,
            angle: e.angle,
            stacks: e.stacks,
            level: e.tier,
            t: 0,
            duration: 0.36,
          });
          if (e.armorBreak) {
            const target = ballById.get(e.targetId);
            const anchor = target ?? { id: e.targetId, x: e.x, y: e.y };
            this.emitParticles(anchor.x, anchor.y, '#ffdb39', 10, 1);
            this.emitText(anchor, '破甲', '#ffdb39', snapshot);
          }
          break;
        }

        case EVENT_TYPES.SWORD_TIER_UP: {
          const ball = ballById.get(e.ballId);
          if (ball) this.emitParticles(ball.x, ball.y, '#ffdb39', 8, 1);
          break;
        }

        case EVENT_TYPES.VAMPIRE_BITE: {
          const ball = ballById.get(e.ballId);
          if (ball) this.emitParticles(ball.x, ball.y, '#ff3449', 8, 1);
          break;
        }

        case EVENT_TYPES.VAMPIRE_DRAIN: {
          const src = ballById.get(e.sourceId);
          this.emitParticles(e.x, e.y, '#ff3449', 8, 1);
          const prev = this._lastVampireReserve.get(e.sourceId) ?? 0;
          if (e.reserveBalance > prev) {
            const saved = e.reserveBalance - prev;
            const anchor = src ?? { id: e.sourceId, x: e.x, y: e.y };
            this.emitText(anchor, `血库 +${saved}`, '#ff3449', snapshot);
          }
          this._lastVampireReserve.set(e.sourceId, e.reserveBalance);
          break;
        }

        case EVENT_TYPES.PORTAL_OPEN: {
          this.emitParticles(e.x, e.y, '#ba77ff', 8, 0);
          break;
        }

        case EVENT_TYPES.PORTAL_WARP: {
          this.emitParticles(e.fromX, e.fromY, '#ba77ff', 12, 1);
          this.emitParticles(e.toX, e.toY, '#ba77ff', 12, 1);
          this.trails.delete(e.ballId);
          break;
        }

        case EVENT_TYPES.PORTAL_RESONATE: {
          const ball = ballById.get(e.ballId);
          const portal = snapshot?.entities?.portals?.find((p) => p.eid === e.eid);
          const anchor = portal
            ? { id: e.ballId, x: portal.x, y: portal.y, status: ball?.status ?? null }
            : (ball ?? { id: e.ballId, x: 0, y: 0 });
          this.emitParticles(anchor.x, anchor.y, '#ba77ff', 10, 1);
          this.emitText(anchor, '共鸣', '#ba77ff', snapshot);
          break;
        }

        case EVENT_TYPES.SHIELD_BASH: {
          const st = this._ensureShieldState(e.ballId);
          st.bashAt = this.viewTime;
          st.bashDir = e.angle;
          this.emitParticles(e.x, e.y, '#ff943a', 12, 1);
          break;
        }

        case EVENT_TYPES.GARDEN_SEED: {
          this.emitParticles(e.x, e.y, '#63ed91', 6, 0);
          break;
        }

        case EVENT_TYPES.GARDEN_BLOOM: {
          const thorn = snapshot?.entities?.thorns?.find((t) => t.eid === e.eid);
          if (thorn) this.emitParticles(thorn.x, thorn.y, '#baff73', 10, 1);
          break;
        }

        case EVENT_TYPES.GARDEN_THORN_HIT: {
          const target = ballById.get(e.targetId);
          this.bloomAnims.push({
            ownerId: e.ballId,
            x: e.x,
            y: e.y,
            tx: target?.x ?? e.x,
            ty: target?.y ?? e.y,
            t: 0,
            duration: 0.68,
          });
          this.emitParticles(e.x, e.y, '#63ed91', 12, 1);
          break;
        }

        case EVENT_TYPES.FROST_LANCE: {
          this.emitParticles(e.x, e.y, '#56caff', 6, 0);
          break;
        }

        case EVENT_TYPES.FROST_CHILL: {
          this.emitParticles(e.x, e.y, '#56caff', 8, 1);
          break;
        }

        case EVENT_TYPES.FROST_FREEZE: {
          const target = ballById.get(e.targetId);
          if (target) this.emitParticles(target.x, target.y, '#56caff', 12, 2);
          break;
        }

        case EVENT_TYPES.FROST_SHATTER: {
          const target = ballById.get(e.targetId);
          const x = target?.x ?? 0;
          const y = target?.y ?? 0;
          this.shatters.push({
            kind: 'frost',
            ballId: e.targetId,
            x,
            y,
            t: 0,
            duration: 0.44,
          });
          this.emitParticles(x, y, '#56caff', 14, 2);
          break;
        }

        case EVENT_TYPES.LIGHTNING_STRIKE: {
          const src = ballById.get(e.ballId);
          const primary = ballById.get(e.targetId);
          const seed = e.seed || 1;
          if (Array.isArray(e.hops) && e.hops.length > 0) {
            let prev = src;
            e.hops.forEach((hop, idx) => {
              if (hop && typeof hop === 'object') {
                const x1 = hop.fromX ?? hop.x ?? prev?.x;
                const y1 = hop.fromY ?? hop.y ?? prev?.y;
                const dstBall = hop.toId != null ? ballById.get(hop.toId) : hop.targetId != null ? ballById.get(hop.targetId) : null;
                const x2 = hop.toX ?? hop.X ?? dstBall?.x;
                const y2 = hop.toY ?? hop.Y ?? dstBall?.y;
                if (Number.isFinite(x1) && Number.isFinite(y1) && Number.isFinite(x2) && Number.isFinite(y2)) {
                  this.arcs.push({
                    x: x1,
                    y: y1,
                    X: x2,
                    Y: y2,
                    hop: hop.hop ?? idx,
                    seed: seed + idx,
                    t: 0,
                    duration: 0.44,
                  });
                  prev = { x: x2, y: y2 };
                }
              } else if (typeof hop === 'number') {
                const nextBall = ballById.get(hop);
                if (prev && nextBall) {
                  this.arcs.push({
                    x: prev.x,
                    y: prev.y,
                    X: nextBall.x,
                    Y: nextBall.y,
                    hop: idx,
                    seed: seed + idx,
                    t: 0,
                    duration: 0.44,
                  });
                  prev = nextBall;
                }
              }
            });
          } else if (src && primary) {
            this.arcs.push({
              x: src.x,
              y: src.y,
              X: primary.x,
              Y: primary.y,
              hop: 0,
              seed,
              t: 0,
              duration: 0.44,
            });
          }
          if (primary) {
            this.emitParticles(primary.x, primary.y, '#ffe435', 14, 2);
            this.emitText(primary, '带电', '#ffe435', snapshot);
          }
          break;
        }

        case EVENT_TYPES.LIGHTNING_SPARK_TRANSFER: {
          const dst = ballById.get(e.toBallId);
          if (dst) {
            this.emitParticles(dst.x, dst.y, '#ffe435', 10, 1);
            this.emitText(dst, '导电', '#ffe435', snapshot);
          }
          break;
        }

        case EVENT_TYPES.LIGHTNING_SPARK_DETONATE: {
          const target = ballById.get(e.ballId);
          const anchor = anchorOf(e, target);
          this.shatters.push({
            kind: 'spark',
            ballId: e.ballId,
            x: anchor.x,
            y: anchor.y,
            t: 0,
            duration: 0.46,
          });
          this.emitParticles(anchor.x, anchor.y, '#ffe435', 14, 2);
          this.emitText(anchor, '引爆', '#ffe435', snapshot);
          break;
        }

        case EVENT_TYPES.CHARM_CAST: {
          const target = ballById.get(e.targetId);
          if (target) this.emitParticles(target.x, target.y, '#ff78be', 10, 1);
          break;
        }

        case EVENT_TYPES.CHARM_HEARTBREAK: {
          const target = ballById.get(e.targetId);
          const x = target?.x ?? 0;
          const y = target?.y ?? 0;
          this.shatters.push({
            kind: 'charm',
            ballId: e.targetId,
            x,
            y,
            t: 0,
            duration: 0.56,
          });
          this.emitParticles(x, y, '#ff78be', 14, 2);
          break;
        }

        case EVENT_TYPES.CHARM_TRAP_TRIGGER: {
          const target = ballById.get(e.targetId);
          if (target) {
            this.emitParticles(target.x, target.y, '#ff78be', 10, 1);
            this.emitText(target, '回心', '#ff78be', snapshot);
          }
          break;
        }

        case EVENT_TYPES.GRAVITY_WELL_SPAWN: {
          this.emitParticles(e.x, e.y, '#c4d3fa', 10, 1);
          break;
        }

        case EVENT_TYPES.GRAVITY_WELL_COLLAPSE: {
          this.emitParticles(e.x, e.y, '#c4d3fa', 16, 2);
          break;
        }

        case EVENT_TYPES.WIND_GUST_BURST: {
          this.emitParticles(e.x, e.y, '#35f6e4', 12, 1);
          if (e.fromWake) {
            this.emitText({ x: e.x, y: e.y }, '风眼', '#35f6e4', snapshot);
          }
          break;
        }

        case EVENT_TYPES.WIND_WALL_SLAM: {
          this.wallSlams.push({
            x: e.x,
            y: e.y,
            normalX: e.normalX,
            normalY: e.normalY,
            t: 0,
            duration: 0.36,
          });
          this.emitParticles(e.x, e.y, '#35f6e4', 14, 2);
          break;
        }

        case EVENT_TYPES.ROCK_DROP: {
          this.emitParticles(e.x, e.y, '#d39b69', 6, 0);
          break;
        }

        case EVENT_TYPES.ROCK_IMPACT: {
          this.emitParticles(e.x, e.y, '#d39b69', 16, 2);
          break;
        }

        case EVENT_TYPES.ROCK_AFTERSHOCK: {
          const target = ballById.get(e.targetId);
          if (target) {
            this.emitParticles(target.x, target.y, '#d39b69', 12, 1);
            this.emitText(target, '地裂', '#d39b69', snapshot);
          }
          break;
        }

        case EVENT_TYPES.MAGNET_LAUNCH: {
          const ball = ballById.get(e.ballId);
          if (ball) this.emitParticles(ball.x, ball.y, '#b3b9c2', 8, 1);
          break;
        }

        case EVENT_TYPES.MAGNET_LOCK: {
          const ball = ballById.get(e.ballId);
          if (ball) {
            this.emitParticles(ball.x, ball.y, '#b3b9c2', 12, 1);
            this.emitText(ball, '磁锁', '#b3b9c2', snapshot);
          }
          break;
        }

        case EVENT_TYPES.TIME_MARK: {
          const target = ballById.get(e.targetId);
          if (target) {
            this.emitParticles(target.x, target.y, '#ffbf38', 10, 1);
            this._markPaths.set(e.targetId, [[target.x, target.y]]);
          }
          break;
        }

        case EVENT_TYPES.TIME_REWIND: {
          const caster = ballById.get(e.ballId);
          const savedPath = this._markPaths.get(e.targetId);
          this._markPaths.delete(e.targetId);
          this.echoes.push({
            ballId: e.ballId,
            targetId: e.targetId,
            fromX: e.fromX,
            fromY: e.fromY,
            toX: e.toX,
            toY: e.toY,
            path: buildEchoPath(savedPath, e.fromX, e.fromY, e.toX, e.toY),
            t: 0,
            duration: 0.46,
          });
          this.trails.delete(e.targetId);
          this.emitParticles(e.toX, e.toY, '#ffbf38', 14, 2);
          if (e.selfHeal > 0 && caster) {
            this.emitText(caster, `回溯 +${e.selfHeal}`, '#61ffb2', snapshot);
          }
          if (e.extraDamage > 0) {
            this.emitText({ id: e.targetId, x: e.toX, y: e.toY }, '回响', '#ffbf38', snapshot);
          }
          break;
        }

        case EVENT_TYPES.EMBER_LOOP_DETONATE: {
          const caster = ballById.get(e.ballId);
          this.loopFlashes.push({
            ballId: e.ballId,
            ownerId: e.ballId,
            polygon: Array.isArray(e.polygon) ? e.polygon : [],
            t: 0,
            duration: 0.45,
          });
          this.emitParticles(e.x, e.y, accentOf('ember'), 16, 2);
          this.emitText(anchorOf(e, caster), '焚环', accentOf('ember'), snapshot);
          break;
        }

        case EVENT_TYPES.HIVE_SPAWN: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('hive'), 10, 1);
            this.emitText(caster, '蜂群', accentOf('hive'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.HIVE_STING: {
          const target = ballById.get(e.targetId);
          if (target) this.emitParticles(target.x, target.y, accentOf('hive'), 8, 1);
          break;
        }

        case EVENT_TYPES.MIRROR_SUMMON: {
          const caster = ballById.get(e.ballId);
          const target = e.targetId != null ? ballById.get(e.targetId) : null;
          const msg = e.mimicRoleKey
            ? `复刻·${ROLE_BY_KEY[e.mimicRoleKey]?.name ?? e.mimicRoleKey}`
            : '映照';
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('mirror'), 10, 1);
            this.emitText(caster, msg, accentOf('mirror'), snapshot);
            if (e.mimicRoleKey && target) {
              this.rays.push({
                fromId: caster.id,
                toId: target.id,
                fromX: caster.x,
                fromY: caster.y,
                toX: target.x,
                toY: target.y,
                color: accentOf(e.mimicRoleKey),
                t: 0,
                duration: 42 / TICK_HZ,
              });
            }
          }
          break;
        }

        case EVENT_TYPES.MIRROR_SWAP: {
          const caster = ballById.get(e.ballId);
          this.trails.delete(e.ballId);
          this.emitParticles(e.fromX, e.fromY, accentOf('mirror'), 10, 1);
          this.emitParticles(e.toX, e.toY, accentOf('mirror'), 10, 1);
          this.emitText(
            { id: e.ballId, x: e.toX, y: e.toY, status: caster?.status ?? null },
            '换位',
            accentOf('mirror'),
            snapshot,
          );
          if (this.visualFlags?.mirrorAfterimage) {
            this.mirrorAfterimages.push({
              x: e.fromX,
              y: e.fromY,
              toX: e.toX,
              toY: e.toY,
              roleKey: caster?.roleKey ?? 'mirror',
              t: 0,
              duration: 0.34,
            });
          }
          break;
        }

        case EVENT_TYPES.MIRROR_SHATTER: {
          this.emitParticles(e.x, e.y, accentOf('mirror'), 14, 2);
          this.emitText({ x: e.x, y: e.y }, '碎镜', accentOf('mirror'), snapshot);
          break;
        }

        case EVENT_TYPES.DICE_ROLL: {
          const caster = ballById.get(e.ballId);
          const idx = Math.max(0, Math.min(5, (e.face | 0) - 1));
          const glyph = DICE_GLYPHS[idx] ?? '⚄';
          this.diceRolls.set(e.ballId, { face: e.face, streak: e.streak, at: this.viewTime });
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('dice'), 10, 1);
            this.emitText(
              caster,
              glyph + (e.streak >= 2 ? ' ×2' : ''),
              accentOf('dice'),
              snapshot,
            );
          }
          break;
        }

        case EVENT_TYPES.DICE_JACKPOT: {
          const caster = ballById.get(e.ballId);
          const roll = this.diceRolls.get(e.ballId);
          this.jackpots.push({
            ballId: e.ballId,
            face: roll?.face ?? caster?.telemetry?.face ?? 6,
            t: 0,
            duration: 1.5,
          });
          if (caster) this.emitParticles(caster.x, caster.y, '#ffdb39', 20, 2);
          break;
        }

        case EVENT_TYPES.PLAGUE_INFECT: {
          const target = ballById.get(e.targetId);
          if (target) {
            this.emitParticles(target.x, target.y, accentOf('plague'), 10, 1);
            this.emitText(target, '感染', accentOf('plague'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.PLAGUE_MUTATE: {
          const src = ballById.get(e.sourceId);
          if (src) {
            this.emitParticles(src.x, src.y, '#ff805b', 12, 1);
            this.emitText(src, '变异', accentOf('plague'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.TIDE_WAVE: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('tide'), 10, 1);
            this.emitText(caster, e.direction >= 0 ? '涨潮' : '退潮', accentOf('tide'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.PUPPET_LINK: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('puppet'), 10, 1);
            this.emitText(caster, '牵线', accentOf('puppet'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.PUPPET_TRANSFER: {
          const target = ballById.get(e.targetId);
          if (target) this.emitParticles(target.x, target.y, '#dd95ff', 8, 1);
          break;
        }

        case EVENT_TYPES.PUPPET_SNAP: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('puppet'), 12, 2);
            this.emitText(caster, e.overstretched ? '断弦' : '收弦', accentOf('puppet'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.SPLIT_DIVIDE: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('split'), 14, 2);
            this.emitText(caster, '裂变', accentOf('split'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.SPLIT_SHOOT: {
          this.emitParticles(e.x, e.y, accentOf('split'), 8, 1);
          this.emitText({ id: e.ballId, x: e.x, y: e.y }, '飞胞', accentOf('split'), snapshot);
          break;
        }

        case EVENT_TYPES.SPLIT_MERGE: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('split'), 10, 1);
            this.emitText(caster, '融合', accentOf('split'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.SPLIT_SUCCEED: {
          const succ = ballById.get(e.successorId) ?? ballById.get(e.predecessorId);
          if (succ) {
            this.emitParticles(succ.x, succ.y, accentOf('split'), 14, 2);
            this.emitText(succ, '接替', accentOf('split'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.RAGE_CHARGE: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('rage'), 10, 1);
            this.emitText(caster, '猛冲', accentOf('rage'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.RAGE_SLASH: {
          const caster = ballById.get(e.ballId);
          this.slashes.push({
            ownerId: e.ballId,
            x: e.x,
            y: e.y,
            angle: e.angle,
            heal: e.heal,
            drain: e.heal > 0,
            t: 0,
            duration: 0.65,
          });
          this.emitParticles(e.x, e.y, accentOf('rage'), 12, 1);
          if (caster) this.emitText(caster, '狂击', accentOf('rage'), snapshot);
          break;
        }

        case EVENT_TYPES.RAGE_UNDYING: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, '#ff8748', 16, 2);
            this.emitText(caster, '不屈', accentOf('rage'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.BREW_THROW: {
          const caster = ballById.get(e.ballId);
          const ink = BREW_INKS[(e.reagentIndex | 0) % 3] ?? accentOf('brew');
          this.emitParticles(e.x, e.y, ink, 10, 1);
          this.emitText(caster ?? { id: e.ballId, x: e.x, y: e.y }, '投药', accentOf('brew'), snapshot);
          break;
        }

        case EVENT_TYPES.BREW_MIX: {
          const kind = String(e.mixKind ?? '').toLowerCase();
          const mixText =
            kind.includes('freeze') || kind.includes('stasis') || kind.includes('blue_gold')
              ? '冰封'
              : kind.includes('extract') || kind.includes('siphon') || kind.includes('red_gold')
                ? '萃取'
                : '爆燃';
          const mixColor =
            mixText === '冰封' ? BREW_INKS[1] : mixText === '萃取' ? BREW_INKS[2] : BREW_INKS[0];
          this.emitParticles(e.x, e.y, mixColor, 16, 2);
          this.emitText({ x: e.x, y: e.y }, mixText, accentOf('brew'), snapshot);
          break;
        }

        case EVENT_TYPES.BUILDER_WALL_PLACE: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('builder'), 10, 1);
            this.emitText(
              caster,
              e.wallCount >= 4 ? '围城' : '筑墙',
              accentOf('builder'),
              snapshot,
            );
          }
          break;
        }

        case EVENT_TYPES.BUILDER_WALL_SHATTER: {
          this.emitParticles(e.x, e.y, accentOf('builder'), 14, 2);
          this.emitText({ x: e.x, y: e.y }, '碎墙', accentOf('builder'), snapshot);
          break;
        }

        case EVENT_TYPES.BUILDER_SIEGE_DETONATE: {
          const cx = (snapshot?.width ?? DEFAULT_ARENA_WIDTH) / 2;
          const cy = (snapshot?.height ?? DEFAULT_ARENA_HEIGHT) / 2;
          this.emitParticles(cx, cy, accentOf('builder'), 18, 2);
          break;
        }

        case EVENT_TYPES.GHOST_PHASE: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('ghost'), 10, 1);
            this.emitText(caster, '虚化', accentOf('ghost'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.GHOST_WISP: {
          const caster = ballById.get(e.ballId);
          if (caster) {
            this.emitParticles(caster.x, caster.y, accentOf('ghost'), 10, 1);
            this.emitText(caster, '现形', accentOf('ghost'), snapshot);
          }
          break;
        }

        case EVENT_TYPES.AREA_BLAST: {
          const duration = Math.max(0.12, (e.durationTicks || 48) / TICK_HZ);
          this.rings.push({
            x: e.x,
            y: e.y,
            r: e.radius,
            color: resolveBlastColor(e.roleKey, e.variant),
            variant: e.variant,
            t: 0,
            duration,
          });
          break;
        }

        default:
          break;
      }
    }
  }

  recordSnapshot(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.balls)) return;
    if (snapshot.tick === this._lastSnapshotTick) return;
    if (snapshot.tick < this._lastSnapshotTick) {
      this.trails.clear();
      this._seenHeartTraps.clear();
      this._markPaths.clear();
    }
    this._lastSnapshotTick = snapshot.tick;

    for (const ball of snapshot.balls) {
      if (!ball.alive) {
        this.trails.delete(ball.id);
        this._markPaths.delete(ball.id);
        continue;
      }
      const st = ball.status ?? {};
      if (st.grappleTargetId == null && st.grappledById == null && !(st.frozenTicks > 0)) {
        let trail = this.trails.get(ball.id);
        if (!trail) {
          trail = [];
          this.trails.set(ball.id, trail);
        }
        trail.unshift([ball.x, ball.y]);
        if (trail.length > TRAIL_LENGTH) trail.length = TRAIL_LENGTH;
      }
      const markPath = this._markPaths.get(ball.id);
      if (markPath) {
        markPath.push([ball.x, ball.y]);
        if (markPath.length > 120) markPath.shift();
      }
    }

    const traps = snapshot.entities?.heartTraps;
    if (Array.isArray(traps)) {
      const activeIds = new Set();
      for (const trap of traps) {
        activeIds.add(trap.eid);
        if (!this._seenHeartTraps.has(trap.eid)) {
          this._seenHeartTraps.add(trap.eid);
          this.emitText({ x: trap.x, y: trap.y }, '心结', '#ff78be', snapshot);
        }
      }
      for (const id of this._seenHeartTraps) {
        if (!activeIds.has(id)) this._seenHeartTraps.delete(id);
      }
    }
  }

  tick(delta) {
    if (!(delta > 0)) return;
    this.viewTime += delta;
    this.finishTimer = Math.max(0, this.finishTimer - delta);
    this.shake = Math.max(0, this.shake - delta * 30);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.life -= delta;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.x += t.vx * delta;
      t.y += t.vy * delta;
      t.life -= delta;
      if (t.life <= 0) this.texts.splice(i, 1);
    }

    const advanceList = (list) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const item = list[i];
        item.t += delta;
        if (item.t >= item.duration) list.splice(i, 1);
      }
    };

    advanceList(this.swings);
    advanceList(this.arcs);
    advanceList(this.bloomAnims);
    advanceList(this.slashes);
    advanceList(this.rings);
    advanceList(this.echoes);
    advanceList(this.loopFlashes);
    advanceList(this.rays);
    advanceList(this.wallSlams);
    advanceList(this.shatters);
    advanceList(this.jackpots);
    advanceList(this.shieldBreakBeams);
    advanceList(this.mirrorAfterimages);
    advanceList(this.deflectSparks);

    for (const [id, rem] of this.hitFlashes.entries()) {
      const next = rem - delta;
      if (next <= 0) this.hitFlashes.delete(id);
      else this.hitFlashes.set(id, next);
    }

    const diceLifetime = 130 / TICK_HZ;
    for (const [id, roll] of this.diceRolls.entries()) {
      if (this.viewTime - roll.at > diceLifetime) this.diceRolls.delete(id);
    }
  }

  addShake(power) {
    const p = Number(power);
    if (Number.isFinite(p) && p > 0) {
      this.shake = Math.max(this.shake, p);
    }
  }

  getShakeOffset(motionEnabled = true, paused = false) {
    if (!motionEnabled || paused || this.shake <= 0) {
      return { x: 0, y: 0 };
    }
    return {
      x: Math.sin(this.shake * 12) * this.shake,
      y: Math.cos(this.shake * 9) * this.shake * 0.7,
    };
  }

  getActiveSwing(ballId) {
    for (let i = this.swings.length - 1; i >= 0; i--) {
      const s = this.swings[i];
      if (s.ballId === ballId && s.t < 0.25) return s;
    }
    return null;
  }

  getHitFlash(ballId) {
    const rem = this.hitFlashes.get(ballId) ?? 0;
    return rem > 0 ? Math.min(1, rem / 0.06) : 0;
  }

  getShieldState(ballId) {
    return this.shieldEvents.get(ballId) ?? null;
  }
}
