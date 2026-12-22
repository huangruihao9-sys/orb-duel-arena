import {
  DEFAULT_ARENA_HEIGHT,
  DEFAULT_ARENA_WIDTH,
  DT,
  FRAME_DELTA_MAX_SEC,
  PLAYBACK_RATES,
  PREVIEW_ARENA_HEIGHT,
  PREVIEW_ARENA_WIDTH,
} from '../../config/constants.js';
import {
  COMMAND_TYPES,
  createPauseCommand,
  createResetCommand,
  createResumeCommand,
  createStartCommand,
} from '../../protocol/commands.js';
import { ROLE_PALETTE } from '../design/palette.js';
import { createVisualFlags } from '../design/visual-flags.js';
import { RoleVisualRegistry } from '../roles/index.js';
import { ClientVfxStore } from '../vfx/store.js';
import { AudioConsumer } from '../audio/consumer.js';
import { FeedbackConsumer } from '../feedback/consumer.js';
import { ArenaViewport } from '../render/viewport.js';
import { SpriteCache } from '../render/sprites.js';
import { ArenaRenderer } from '../render/scene.js';
import { PortraitCache } from '../render/portraits.js';
import { HudView } from '../ui/hud.js';
import { PickerView } from '../ui/picker.js';
import { RulesView } from '../ui/rules.js';
import { bindAppControls } from '../ui/controls.js';

const DEFAULT_SEATS = Object.freeze([{ roleKey: 'sword' }, { roleKey: 'vampire' }]);

function nextBrowserSeed() {
  return (Math.random() * 0x7fffffff) >>> 0 || 1;
}

export class GameController {
  constructor({
    root = globalThis.document,
    seed,
    createEngine,
    listScenarios,
    createScenarioEngine,
    visualFlags,
    registry = RoleVisualRegistry,
    palette = ROLE_PALETTE,
    sprites,
    portraits,
  } = {}) {
    if (typeof createEngine !== 'function') {
      throw new TypeError('GameController requires a createEngine function');
    }

    this.root = root ?? globalThis.document ?? null;
    this.createEngine = createEngine;
    this.seed = seed;
    this.listScenarios = typeof listScenarios === 'function' ? listScenarios : () => [];
    this.createScenarioEngine =
      typeof createScenarioEngine === 'function' ? createScenarioEngine : null;
    this.visualFlags = createVisualFlags(visualFlags);
    this.registry = registry;
    this.palette = palette;
    this.sprites = sprites ?? new SpriteCache();
    this.portraits =
      portraits ??
      new PortraitCache({
        registry: this.registry,
        palette: this.palette,
        sprites: this.sprites,
        root: this.root,
      });

    this.rate = 1;
    this.motionEnabled = true;
    this.runningLoop = false;
    this.rafId = null;
    this.lastNow = 0;
    this.carry = 0;
    this.lastMode = null;
    this.preview = null;
    this.destroyed = false;

    this.engine = this.createEngine({
      seed: this.seed ?? nextBrowserSeed(),
      width: DEFAULT_ARENA_WIDTH,
      height: DEFAULT_ARENA_HEIGHT,
      seats: DEFAULT_SEATS.map((seat) => ({ ...seat })),
    });

    this.mainVfx = new ClientVfxStore({
      palette: this.palette,
      visualFlags: this.visualFlags,
    });
    this.audio = new AudioConsumer({ registry: this.registry });
    this.feedback = new FeedbackConsumer({
      vfxStore: this.mainVfx,
      addShake: (power) => this.mainVfx.addShake?.(power),
      onShake: (power) => this.mainVfx.addShake?.(power),
    });

    const stageEl = this.root?.getElementById?.('stage') ?? null;
    const arenaCanvas = this.root?.getElementById?.('arena') ?? null;
    const arenaCtx = arenaCanvas?.getContext?.('2d') ?? null;

    this.viewport = new ArenaViewport({
      stage: stageEl,
      canvas: arenaCanvas,
    });
    this.mainRenderer = new ArenaRenderer({
      ctx: arenaCtx,
      canvas: arenaCanvas,
      registry: this.registry,
      palette: this.palette,
      sprites: this.sprites,
      visualFlags: this.visualFlags,
    });

    this.hud = new HudView({
      root: this.root,
      registry: this.registry,
      palette: this.palette,
    });
    this.rules = new RulesView({
      root: this.root,
      palette: this.palette,
    });
    this.picker = new PickerView({
      root: this.root,
      registry: this.registry,
      palette: this.palette,
      portraits: this.portraits,
      listScenarios: this.listScenarios,
      onOpenPreview: (roleKey, canvas, callbacks) =>
        this.#openPreview(roleKey, canvas, callbacks),
      onSelectStage: (stageIndex) => this.#selectPreviewStage(stageIndex),
      onReplayPreview: () => this.#replayPreview(),
      onClosePreview: () => this.#closePreview(),
      onApply: (command) => this.#applyConfig(command),
    });

    this.controls = bindAppControls({
      root: this.root,
      onTogglePlay: () => this.togglePlay(),
      onReset: () => this.resetMatch(true),
      onOpenSettings: () => this.#openSettings(),
      onOpenRules: () => this.rules.open(),
      onRateChange: (rate) => this.setRate(rate),
      onToggleSound: () => this.#toggleSound(),
      onMotionChange: (enabled) => this.#setMotion(enabled),
      initialRate: this.rate,
      initialSoundEnabled: this.audio.isEnabled?.() ?? true,
    });
  }

  start() {
    if (this.destroyed) return;
    this.#syncMainView(true);
    this.viewport?.observe?.(() => {
      const snap = this.getSnapshot();
      if (!snap) return;
      this.viewport.fit?.(snap.width, snap.height);
      this.mainRenderer?.draw?.(snap, this.mainVfx, { motionEnabled: this.motionEnabled });
    });

    if (this.runningLoop) return;
    this.runningLoop = true;
    this.#scheduleFrame();
  }

  stop() {
    this.runningLoop = false;
    if (this.rafId != null && typeof globalThis.cancelAnimationFrame === 'function') {
      globalThis.cancelAnimationFrame(this.rafId);
    }
    this.rafId = null;
    this.carry = 0;
  }

  getSnapshot() {
    return this.engine?.snapshot?.() ?? null;
  }

  getPreviewSnapshot() {
    return this.preview?.engine?.snapshot?.() ?? null;
  }

  setRate(rate) {
    const parsed = Number(rate);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    if (PLAYBACK_RATES.length && !PLAYBACK_RATES.includes(parsed)) return;
    this.rate = parsed;
    this.controls?.syncRate?.(parsed);
  }

  togglePlay() {
    const snap = this.getSnapshot();
    if (!snap) return;
    if (snap.mode === 'ended') {
      this.resetMatch(true);
    } else if (snap.mode === 'running') {
      this.dispatch(createPauseCommand());
    } else if (snap.mode === 'paused') {
      this.dispatch(createResumeCommand());
    } else {
      this.dispatch(createStartCommand());
    }
  }

  resetMatch(autoStart = true) {
    this.dispatch(createResetCommand());
    if (autoStart) {
      this.dispatch(createStartCommand());
    }
    return this.getSnapshot();
  }

  dispatch(command) {
    if (!command || typeof command !== 'object') return this.getSnapshot();
    if (command.type === COMMAND_TYPES.CONFIGURE || command.type === COMMAND_TYPES.RESET) {
      command = { ...command, seed: command.seed ?? this.seed ?? nextBrowserSeed() };
    }

    switch (command.type) {
      case COMMAND_TYPES.CONFIGURE: {
        this.carry = 0;
        if (typeof this.engine?.dispatch === 'function' || typeof this.engine?.configure === 'function') {
          this.#sendToEngine(this.engine, command);
        } else {
          this.engine = this.createEngine({
            width: command.width,
            height: command.height,
            seats: command.seats,
            seed: command.seed,
          });
        }
        this.mainVfx?.reset?.();
        this.#drainMainEvents(false);
        this.#syncMainView(true);
        break;
      }
      case COMMAND_TYPES.RESET: {
        this.carry = 0;
        this.#sendToEngine(this.engine, command);
        this.mainVfx?.reset?.();
        this.#drainMainEvents(false);
        this.#syncMainView(true);
        break;
      }
      case COMMAND_TYPES.START: {
        this.carry = 0;
        this.audio?.unlock?.();
        this.#sendToEngine(this.engine, command);
        this.#drainMainEvents(true);
        this.#syncMainView(false);
        break;
      }
      case COMMAND_TYPES.PAUSE: {
        this.carry = 0;
        this.#sendToEngine(this.engine, command);
        this.#syncMainView(false);
        break;
      }
      case COMMAND_TYPES.RESUME: {
        this.carry = 0;
        this.audio?.unlock?.();
        this.#sendToEngine(this.engine, command);
        this.#syncMainView(false);
        break;
      }
      default: {
        this.#sendToEngine(this.engine, command);
        this.#drainMainEvents(true);
        this.#syncMainView(false);
        break;
      }
    }

    return this.getSnapshot();
  }

  tickFrame(now) {
    if (this.destroyed) return;
    const currentNow = typeof now === 'number' && Number.isFinite(now) ? now : this.lastNow;
    const rawDelta = Math.min(FRAME_DELTA_MAX_SEC, Math.max(0, (currentNow - this.lastNow) / 1000));
    this.lastNow = currentNow;

    const optionsDialog = this.root?.getElementById?.('options') ?? null;
    const optionsOpen = Boolean(optionsDialog?.open || this.picker?.isOpen);
    const openDialog = this.root?.querySelector?.('dialog[open]') ?? null;
    const anyDialogOpen = Boolean(openDialog || optionsOpen);

    if (!anyDialogOpen) {
      let snap = this.getSnapshot();
      if (snap) {
        if (snap.mode === 'running') {
          this.carry += rawDelta * this.rate;
          while (this.carry >= DT && snap.mode === 'running') {
            const events = this.#stepEngine(this.engine);
            this.carry -= DT;
            snap = this.getSnapshot();
            this.#consumeMainEvents(events, snap);
            this.mainVfx?.recordSnapshot?.(snap);
            if (!snap || snap.mode !== 'running') {
              this.carry = 0;
              break;
            }
          }
        }

        if (snap) {
          if (snap.mode !== this.lastMode) {
            this.lastMode = snap.mode;
            this.hud.updatePlayButton(snap.mode);
          }
          this.hud.update(snap);
          const visualDelta =
            snap.mode === 'running' || snap.mode === 'ended' ? rawDelta * this.rate : 0;
          this.mainVfx?.tick?.(visualDelta);
          this.mainRenderer?.draw?.(snap, this.mainVfx, { motionEnabled: this.motionEnabled });
        }
      }
    }

    if (optionsOpen && this.preview) {
      this.#tickPreview(currentNow);
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stop();
    this.#closePreview();
    this.viewport?.disconnect?.();
    this.controls?.dispose?.();
    this.picker?.destroy?.();
    this.rules?.destroy?.();
  }

  #scheduleFrame() {
    if (!this.runningLoop || this.destroyed) return;
    if (typeof globalThis.requestAnimationFrame !== 'function') return;
    this.rafId = globalThis.requestAnimationFrame((now) => {
      this.rafId = null;
      if (!this.runningLoop || this.destroyed) return;
      this.tickFrame(now);
      this.#scheduleFrame();
    });
  }

  #sendToEngine(engine, command) {
    if (!engine || !command) return undefined;
    if (typeof engine.dispatch === 'function') {
      return engine.dispatch(command);
    }
    switch (command.type) {
      case COMMAND_TYPES.CONFIGURE:
        return engine.configure?.({
          seed: command.seed,
          width: command.width,
          height: command.height,
          seats: command.seats,
        });
      case COMMAND_TYPES.START:
        return engine.start?.();
      case COMMAND_TYPES.PAUSE:
        return engine.pause?.();
      case COMMAND_TYPES.RESUME:
        return engine.resume?.();
      case COMMAND_TYPES.RESET:
        return engine.reset?.({ seed: command.seed });
      case COMMAND_TYPES.STEP:
        return engine.step?.(command.ticks ?? 1);
      case COMMAND_TYPES.LOAD_SCENARIO:
        return engine.loadScenario?.(command);
      default:
        return undefined;
    }
  }

  #stepEngine(engine) {
    const result = engine.step(1);
    if (typeof engine.drainEvents === 'function') {
      const drained = engine.drainEvents();
      if (Array.isArray(drained) && drained.length > 0) return drained;
    }
    if (Array.isArray(result)) return result;
    if (Array.isArray(result?.events)) return result.events;
    return [];
  }

  #drainMainEvents(consume) {
    if (typeof this.engine?.drainEvents !== 'function') return;
    const events = this.engine.drainEvents();
    if (consume && Array.isArray(events) && events.length > 0) {
      this.#consumeMainEvents(events, this.getSnapshot());
    }
  }

  #consumeMainEvents(events, snapshot) {
    if (!Array.isArray(events) || events.length === 0) return;
    this.mainVfx?.consume?.(events, snapshot);
    this.audio?.consume?.(events, snapshot);
    this.feedback?.consume?.(events, snapshot);
  }

  #syncMainView(rebuildRoster) {
    const snap = this.getSnapshot();
    if (!snap) return;
    if (rebuildRoster) {
      this.hud.renderRoster(snap);
      this.viewport?.fit?.(snap.width, snap.height);
    }
    this.lastMode = snap.mode;
    this.hud.updatePlayButton(snap.mode);
    this.hud.update(snap);
    this.mainVfx?.recordSnapshot?.(snap);
    this.mainRenderer?.draw?.(snap, this.mainVfx, { motionEnabled: this.motionEnabled });
  }

  #openSettings() {
    const snap = this.getSnapshot();
    if (!snap) return;
    this.picker.open(snap);
  }

  #applyConfig(configureCommand) {
    this.dispatch(configureCommand);
    this.dispatch(createStartCommand());
  }

  #toggleSound() {
    const enabled = Boolean(this.audio?.toggleSound?.());
    if (enabled) {
      this.audio?.playToggleChime?.();
    }
    return enabled;
  }

  #setMotion(enabled) {
    this.motionEnabled = Boolean(enabled);
    this.feedback?.setMotionEnabled?.(this.motionEnabled);
  }

  #openPreview(roleKey, canvas, callbacks = {}) {
    const scenarios = this.listScenarios(roleKey) ?? [];
    if (!scenarios.length || !canvas || !this.createScenarioEngine) {
      this.preview = null;
      return;
    }

    const ctx = canvas.getContext?.('2d') ?? null;
    if (ctx && canvas.width && canvas.height) {
      ctx.setTransform?.(
        canvas.width / PREVIEW_ARENA_WIDTH,
        0,
        0,
        canvas.height / PREVIEW_ARENA_HEIGHT,
        0,
        0,
      );
    }

    const vfxStore = new ClientVfxStore({
      palette: this.palette,
      visualFlags: this.visualFlags,
    });
    const renderer = new ArenaRenderer({
      ctx,
      canvas,
      registry: this.registry,
      palette: this.palette,
      sprites: this.sprites,
      visualFlags: this.visualFlags,
    });

    this.preview = {
      roleKey,
      scenarios,
      stageIndex: 0,
      auto: true,
      engine: null,
      renderer,
      vfxStore,
      lastNow: null,
      carry: 0,
      elapsedInStage: 0,
      callbacks,
    };

    this.#loadPreviewStage(0);
  }

  #loadPreviewStage(stageIndex) {
    const p = this.preview;
    if (!p || !p.scenarios.length || !this.createScenarioEngine) return;

    const count = p.scenarios.length;
    const idx = ((stageIndex % count) + count) % count;
    const scenario = p.scenarios[idx];

    p.stageIndex = idx;
    p.lastNow = null;
    p.carry = 0;
    p.elapsedInStage = 0;
    p.vfxStore?.reset?.();

    const engine = this.createScenarioEngine(scenario.id, {
      width: PREVIEW_ARENA_WIDTH,
      height: PREVIEW_ARENA_HEIGHT,
    });
    p.engine = engine;

    let snap = engine.snapshot();
    if (snap?.mode === 'ready') {
      this.#sendToEngine(engine, createStartCommand());
      snap = engine.snapshot();
    }
    if (typeof engine.drainEvents === 'function') {
      const initEvents = engine.drainEvents();
      if (Array.isArray(initEvents) && initEvents.length > 0) {
        p.vfxStore?.consume?.(initEvents, snap);
      }
    }

    p.callbacks?.onStage?.(idx, p.auto, scenario.tip ?? '');
    if (snap) {
      p.vfxStore?.recordSnapshot?.(snap);
      p.renderer?.draw?.(snap, p.vfxStore, { motionEnabled: false });
      const actor = snap.balls?.[0];
      if (actor) {
        p.callbacks?.onBadge?.(p.roleKey, actor.telemetry);
      }
    }
  }

  #selectPreviewStage(stageIndex) {
    if (!this.preview) return;
    this.preview.auto = stageIndex === null;
    this.#loadPreviewStage(stageIndex ?? this.preview.stageIndex);
  }

  #replayPreview() {
    if (!this.preview) return;
    this.#loadPreviewStage(this.preview.stageIndex);
  }

  #closePreview() {
    this.preview = null;
  }

  #tickPreview(now) {
    const p = this.preview;
    if (!p || !p.engine) return;

    const scenario = p.scenarios[p.stageIndex];
    const durationSec = scenario?.durationSec ?? scenario?.seconds ?? 3;
    let snap = p.engine.snapshot();

    if (!snap || p.elapsedInStage >= durationSec || snap.mode === 'ended') {
      const nextStage = p.auto ? (p.stageIndex + 1) % p.scenarios.length : p.stageIndex;
      this.#loadPreviewStage(nextStage);
      return;
    }

    const delta =
      p.lastNow === null
        ? 0
        : Math.min(FRAME_DELTA_MAX_SEC, Math.max(0, (now - p.lastNow) / 1000));
    p.lastNow = now;
    p.carry += delta;

    while (p.carry >= DT && snap.mode === 'running') {
      const events = this.#stepEngine(p.engine);
      p.carry -= DT;
      p.elapsedInStage += DT;
      snap = p.engine.snapshot();
      if (events.length > 0) {
        p.vfxStore?.consume?.(events, snap);
      }
      p.vfxStore?.recordSnapshot?.(snap);
      if (!snap || p.elapsedInStage >= durationSec || snap.mode === 'ended') {
        break;
      }
    }

    p.vfxStore?.tick?.(delta);
    if (snap) {
      p.renderer?.draw?.(snap, p.vfxStore, { motionEnabled: false });
      const actor = snap.balls?.[0];
      if (actor) {
        p.callbacks?.onBadge?.(p.roleKey, actor.telemetry);
      }
    }
  }
}
