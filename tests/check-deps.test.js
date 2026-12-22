import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { auditWorkspace } from '../tools/check-deps.js';

async function createFixture(t, files) {
  const dir = await mkdtemp(join(tmpdir(), 'orb-duel-deps-'));
  t.after(async () => {
    await rm(dir, { recursive: true, force: true });
  });
  for (const [relPath, content] of Object.entries(files)) {
    const absPath = join(dir, relPath);
    await mkdir(dirname(absPath), { recursive: true });
    await writeFile(absPath, content, 'utf8');
  }
  return dir;
}

test('auditWorkspace passes on a clean layered architecture and ignores comments/strings', async (t) => {
  const root = await createFixture(t, {
    'src/config/catalog.js': `
      // Comment mentioning window, document, Math.random(), and import '../client/ui.js'
      export const ROLES = [{ key: 'sword', note: "document.body window Math.random()" }];
    `,
    'src/protocol/events.js': `
      import { ROLES } from '../config/catalog.js';
      export const EVENT_TYPES = Object.freeze({ ROUND_START: 'round_start', count: ROLES.length });
    `,
    'src/engine/MatchEngine.js': `
      import { ROLES } from '../config/catalog.js';
      import { EVENT_TYPES } from '../protocol/events.js';
      /* Never call Math.random() or use window in engine */
      export class MatchEngine {
        constructor(rng) {
          this.rng = rng;
          this.meta = { roles: ROLES.length, start: EVENT_TYPES.ROUND_START };
        }
        next() {
          return this.rng.next();
        }
      }
    `,
    'src/engine/scenarios/demo.js': `
      import { MatchEngine } from '../MatchEngine.js';
      export function createDemo(rng) {
        return new MatchEngine(rng);
      }
    `,
    'src/client/runtime/app.js': `
      import { ROLES } from '../../config/catalog.js';
      import { EVENT_TYPES } from '../../protocol/events.js';
      import { MatchEngine } from '../../engine/MatchEngine.js';
      import { createDemo } from '../../engine/scenarios/demo.js';
      export function boot() {
        return { ROLES, EVENT_TYPES, MatchEngine, createDemo, win: window };
      }
    `,
  });

  const result = auditWorkspace(root);
  assert.equal(result.ok, true, JSON.stringify(result.violations, null, 2));
  assert.equal(result.violations.length, 0);
  assert.equal(result.checkedCount, 5);
  assert.equal(result.layerCounts.config, 1);
  assert.equal(result.layerCounts.protocol, 1);
  assert.equal(result.layerCounts.engine, 2);
  assert.equal(result.layerCounts.client, 1);
});

test('auditWorkspace flags engine importing client, referencing browser globals, or calling Math.random()', async (t) => {
  const root = await createFixture(t, {
    'src/client/ui.js': 'export const ui = {};',
    'src/engine/bad.js': `
      import { ui } from '../client/ui.js';
      export function broken() {
        const w = window.innerWidth;
        const r = Math.random();
        return { ui, w, r };
      }
    `,
  });

  const result = auditWorkspace(root);
  assert.equal(result.ok, false);
  const rules = result.violations.map((v) => v.rule);
  assert.ok(rules.includes('engine-no-client-import'), `expected engine-no-client-import in ${rules}`);
  assert.ok(rules.includes('engine-no-browser-global'), `expected engine-no-browser-global in ${rules}`);
  assert.ok(rules.includes('engine-no-math-random'), `expected engine-no-math-random in ${rules}`);
  assert.equal(result.violations.length, 3);
});

test('auditWorkspace flags client importing internal engine modules while allowing MatchEngine, scenarios, and protocol', async (t) => {
  const root = await createFixture(t, {
    'src/protocol/events.js': 'export const E = {};',
    'src/engine/MatchEngine.js': 'export class MatchEngine {}',
    'src/engine/scenarios/catalog.js': 'export const SCENARIOS = [];',
    'src/engine/roles/sword.js': 'export const sword = {};',
    'src/engine/pipeline/step.js': 'export function step() {}',
    'src/engine/rules/damage.js': 'export function damage() {}',
    'src/engine/state.js': 'export function createState() {}',
    'src/engine/rng.js': 'export function createRng() {}',
    'src/client/good.js': `
      import { MatchEngine } from '../engine/MatchEngine.js';
      import { SCENARIOS } from '../engine/scenarios/catalog.js';
      import { E } from '../protocol/events.js';
      export const ok = { MatchEngine, SCENARIOS, E };
    `,
    'src/client/bad.js': `
      import { sword } from '../engine/roles/sword.js';
      import { step } from '../engine/pipeline/step.js';
      import { damage } from '../engine/rules/damage.js';
      import { createState } from '../engine/state.js';
      import { createRng } from '../engine/rng.js';
      export const bad = { sword, step, damage, createState, createRng };
    `,
  });

  const result = auditWorkspace(root);
  assert.equal(result.ok, false);
  const badFiles = new Set(result.violations.map((v) => v.file));
  assert.deepEqual([...badFiles], ['src/client/bad.js']);
  assert.equal(result.violations.length, 5);
  assert.ok(result.violations.every((v) => v.rule === 'client-no-engine-internal-import'));
});

test('auditWorkspace flags protocol and config importing engine/client or touching browser globals', async (t) => {
  const root = await createFixture(t, {
    'src/engine/MatchEngine.js': 'export class MatchEngine {}',
    'src/client/ui.js': 'export const ui = {};',
    'src/protocol/bad.js': `
      import { MatchEngine } from '../engine/MatchEngine.js';
      export const x = { MatchEngine, doc: document };
    `,
    'src/config/bad.js': `
      const lazy = () => import('../client/ui.js');
      export const raf = requestAnimationFrame;
      export { lazy };
    `,
  });

  const result = auditWorkspace(root);
  assert.equal(result.ok, false);
  const rules = new Set(result.violations.map((v) => v.rule));
  assert.ok(rules.has('protocol-no-engine-or-client-import'));
  assert.ok(rules.has('protocol-no-browser-global'));
  assert.ok(rules.has('config-no-engine-or-client-import'));
  assert.ok(rules.has('config-no-browser-global'));
  assert.equal(result.violations.length, 4);
});
