// Stage 1/2 Visual Restraint flags: all non-baseline enhancements stay disabled by default.

export const DEFAULT_VISUAL_FLAGS = Object.freeze({
  hitFlash: false,
  shieldBreakBeam: false,
  mirrorAfterimage: false,
  invulnerableSparks: false,
  puppetTensionShake: false,
  duplicateSeatBadge: false,
});

const KNOWN_KEYS = Object.freeze(Object.keys(DEFAULT_VISUAL_FLAGS));

/**
 * Create a frozen visual-flags object merging defaults with boolean overrides for known keys only.
 * @param {Record<string, unknown>} [overrides={}]
 * @returns {Readonly<typeof DEFAULT_VISUAL_FLAGS>}
 */
export function createVisualFlags(overrides = {}) {
  const source = overrides && typeof overrides === 'object' ? overrides : {};
  const merged = {};
  for (const key of KNOWN_KEYS) {
    merged[key] = Object.prototype.hasOwnProperty.call(source, key)
      ? Boolean(source[key])
      : DEFAULT_VISUAL_FLAGS[key];
  }
  return Object.freeze(merged);
}
