// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys from the manifest `config_schema`; the SDK
// fetches it (`gladys.getConfig()`) and notifies every change
// (`gladys.onConfigUpdated()`). This module provides the defaults and
// normalizes the received object, so the rest of the code never deals with
// `undefined` or with numbers typed as strings.
// -----------------------------------------------------------------------------

export const UNIT_SYSTEMS = ['metric', 'imperial'];

// Bounds of the numeric fields, mirrored from the manifest `min`/`max`.
const POLL_FREQUENCY_BOUNDS = [60, 3600];
const OFFLINE_AFTER_BOUNDS = [15, 1440];

// Defaults: they MUST stay consistent with the `default` values declared in
// the `config_schema` of the manifest (checked by test/manifest.test.js).
export const DEFAULT_CONFIG = {
  // My AcuRite account (no default in the manifest: required fields).
  email: '',
  password: '',
  // Unit system of the published features. Fixed by the user rather than
  // copied from the My AcuRite display units, so that a unit changed on the
  // AcuRite side never turns the history of a Gladys feature into nonsense.
  units: 'metric',
  // Seconds between two reads of the My AcuRite cloud. The AcuRite hubs upload
  // about every five minutes: reading faster only repeats the same values.
  poll_frequency: 300,
  // Minutes without a check-in after which a sensor is considered offline.
  offline_after: 120,
};

function clamp(value, [min, max], fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, number));
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: typeof raw.email === 'string' ? raw.email.trim() : DEFAULT_CONFIG.email,
    password: typeof raw.password === 'string' ? raw.password : DEFAULT_CONFIG.password,
    units: UNIT_SYSTEMS.includes(raw.units) ? raw.units : DEFAULT_CONFIG.units,
    poll_frequency: clamp(
      raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency,
      POLL_FREQUENCY_BOUNDS,
      DEFAULT_CONFIG.poll_frequency,
    ),
    offline_after: clamp(
      raw.offline_after ?? DEFAULT_CONFIG.offline_after,
      OFFLINE_AFTER_BOUNDS,
      DEFAULT_CONFIG.offline_after,
    ),
  };
}

/** Whether the account fields needed to reach My AcuRite are filled in. */
export function hasCredentials(config) {
  return Boolean(config.email) && Boolean(config.password);
}
