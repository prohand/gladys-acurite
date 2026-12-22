// -----------------------------------------------------------------------------
// The AcuRite service: reads the My AcuRite cloud, keeps the last known
// sensors, and turns each read into Gladys devices, states, transport badges
// and scene events.
//
// One timer reads every hub of the account at the interval the user chose
// (`poll_frequency`). Gladys' own polling is not used: it would call the cloud
// once per Gladys device, when one request per hub returns all its sensors.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { AcuRiteAuthError, createAcuRiteClient } from './acurite/client.js';
import { hasCredentials, normalizeConfig } from './config.js';
import { buildAllStates, buildDiscoveredDevices, buildTransportEntries } from './devices/index.js';
import { isOnline, parseHubDashboard, readingValue, stationIds } from './devices/station.js';
import { findReading, unitSymbol } from './summary.js';
import { QUANTITIES } from './acurite/sensors.js';

const logger = createLogger({ name: 'acurite' });

// Scene trigger keys, as declared in the manifest `scene_triggers`: forever.
export const SCENE_TRIGGERS = {
  LIGHTNING_DETECTED: 'lightning_detected',
  STATION_STATUS_CHANGED: 'station_status_changed',
};
export const SCENE_TRIGGER_KEYS = Object.values(SCENE_TRIGGERS);

// Re-send an unchanged value once that old, so a stable temperature stays
// recently dated in Gladys.
const STATE_HEARTBEAT_MS = 30 * 60 * 1000;
// The host API takes at most 100 transport entries per request.
const TRANSPORTS_BATCH = 100;

// Application-level status shown in the Configuration screen.
export const STATUS_MESSAGES = {
  missingCredentials: {
    en: 'Enter the email and password of your My AcuRite account.',
    fr: 'Saisissez l’e-mail et le mot de passe de votre compte My AcuRite.',
    de: 'Geben Sie die E-Mail-Adresse und das Passwort Ihres My-AcuRite-Kontos ein.',
    es: 'Introduzca el correo y la contraseña de su cuenta My AcuRite.',
  },
  authFailed: {
    en: 'My AcuRite refused the email or password.',
    fr: 'My AcuRite a refusé l’e-mail ou le mot de passe.',
    de: 'My AcuRite hat die E-Mail-Adresse oder das Passwort abgelehnt.',
    es: 'My AcuRite rechazó el correo o la contraseña.',
  },
  unreachable: {
    en: 'My AcuRite cannot be reached, new attempt at the next refresh.',
    fr: 'My AcuRite est injoignable, nouvel essai au prochain rafraîchissement.',
    de: 'My AcuRite ist nicht erreichbar, neuer Versuch bei der nächsten Aktualisierung.',
    es: 'No se puede acceder a My AcuRite, nuevo intento en la próxima actualización.',
  },
};

/** Thrown by refresh() when the account fields are empty. */
export class MissingCredentialsError extends AcuRiteAuthError {
  constructor() {
    super('The My AcuRite email or password is missing');
    this.name = 'MissingCredentialsError';
  }
}

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {object} [options] injected by the tests
 */
export function createAcuRiteService(
  gladys,
  {
    createClient = createAcuRiteClient,
    now = Date.now,
    setTimer = setTimeout,
    clearTimer = clearTimeout,
    onRefreshed = () => {},
  } = {},
) {
  let config = normalizeConfig();
  let client = null;
  let stations = [];
  let lastRefreshAt = null;
  let lastError = null;
  // What the events are computed against: per device external_id, the last
  // online state and lightning counter seen by a SCHEDULED read.
  const memory = new Map();
  let devicesSignature = null;
  let lastStatusKey = null;
  let queue = Promise.resolve();
  let timer = null;
  let running = false;

  async function setStatus(key, connected, message) {
    if (lastStatusKey === key) {
      return;
    }
    lastStatusKey = key;
    await gladys.setConnectionStatus(connected, message);
  }

  async function publishTransports(cloudReachable) {
    const entries = buildTransportEntries(gladys, stations, config, cloudReachable, now());
    for (let i = 0; i < entries.length; i += TRANSPORTS_BATCH) {
      await gladys.publishTransports(entries.slice(i, i + TRANSPORTS_BATCH));
    }
  }

  async function publishEvent(key, data) {
    try {
      await gladys.publishSceneEvent(key, data);
    } catch (err) {
      // A refused event (rate limit) must not stop the publication of the states.
      logger.error(`Scene event ${key} failed`, err);
    }
  }

  // Compare the new read with the previous scheduled one: one event per
  // TRANSITION (online <-> offline, new lightning strikes), never per read.
  async function emitSceneEvents() {
    const time = now();
    for (const station of stations) {
      const device = stationIds(gladys, station).device;
      const previous = memory.get(device);
      const online = isOnline(station, config, time);
      const count = station.lightningCount;
      if (previous) {
        if (online !== null && previous.online !== null && online !== previous.online) {
          await publishEvent(SCENE_TRIGGERS.STATION_STATUS_CHANGED, {
            device,
            status: online ? 'online' : 'offline',
            station: station.name,
            last_check_in: station.lastCheckIn,
          });
        }
        if (
          count !== null &&
          previous.lightningCount !== null &&
          count !== previous.lightningCount
        ) {
          // The counter restarts every day: a lower count means a reset.
          const strikes = count > previous.lightningCount ? count - previous.lightningCount : count;
          if (strikes > 0) {
            const distanceReading = findReading(station, 'lightning_distance');
            await publishEvent(SCENE_TRIGGERS.LIGHTNING_DETECTED, {
              device,
              strikes,
              distance: distanceReading ? readingValue(distanceReading, config) : null,
              distance_unit: unitSymbol(QUANTITIES.DISTANCE, config),
              station: station.name,
            });
          }
        }
      }
      memory.set(device, {
        online: online ?? previous?.online ?? null,
        lightningCount: count ?? previous?.lightningCount ?? null,
      });
    }
  }

  async function readCloud() {
    const hubs = await client.getHubs();
    const fresh = [];
    for (const hub of hubs) {
      fresh.push(...parseHubDashboard(hub, await client.getHubDashboard(hub.id)));
    }
    return fresh;
  }

  async function doRefresh({ emitEvents }) {
    if (!client) {
      lastError = new MissingCredentialsError();
      await setStatus('missing', false, STATUS_MESSAGES.missingCredentials);
      throw lastError;
    }
    let fresh;
    try {
      fresh = await readCloud();
    } catch (err) {
      lastError = err;
      if (err instanceof AcuRiteAuthError) {
        logger.error('My AcuRite refused the credentials');
        await setStatus('auth', false, STATUS_MESSAGES.authFailed);
      } else {
        logger.warn(`My AcuRite read failed: ${err.message}`);
        await setStatus('unreachable', false, STATUS_MESSAGES.unreachable);
      }
      await publishTransports(false);
      onRefreshed();
      throw err;
    }
    stations = fresh;
    lastRefreshAt = now();
    lastError = null;

    // Re-publish the devices only when their structure changed (first read,
    // a sensor added to the account, units changed): states go on their own.
    const devices = buildDiscoveredDevices(gladys, stations, config);
    const signature = JSON.stringify(devices);
    if (signature !== devicesSignature) {
      await gladys.publishDiscoveredDevices(devices);
      devicesSignature = signature;
    }
    const states = buildAllStates(gladys, stations, config);
    if (states.length > 0) {
      await gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
    }
    await publishTransports(true);
    if (emitEvents) {
      await emitSceneEvents();
    }
    await setStatus('ok', true);
    logger.info(`My AcuRite read: ${stations.length} sensor(s)`);
    onRefreshed();
    return summary();
  }

  function summary() {
    const time = now();
    return {
      hubs: new Set(stations.map((station) => station.hubId)).size,
      stations: stations.length,
      offline: stations.filter((station) => isOnline(station, config, time) === false).length,
    };
  }

  /**
   * Read the cloud now and publish everything. Reads never overlap: a call
   * made during a read runs after it.
   *
   * `emitEvents: false` is for the reads a scene or a user asked for: a scene
   * event fired as the consequence of a scene action could loop. The events
   * are then left to the next scheduled read, which still sees the transition.
   */
  function refresh({ emitEvents = true } = {}) {
    const run = queue.catch(() => {}).then(() => doRefresh({ emitEvents }));
    queue = run;
    return run;
  }

  function schedule(delayMs) {
    clearTimer(timer);
    timer = running ? setTimer(tick, delayMs) : null;
  }

  async function tick() {
    timer = null;
    try {
      await refresh();
    } catch (err) {
      if (err instanceof AcuRiteAuthError) {
        // Retrying a refused password every few minutes could lock the
        // account: wait for the user to change the configuration.
        return;
      }
      logger.debug(`Scheduled read failed: ${err.message}`);
    }
    schedule(config.poll_frequency * 1000);
  }

  return {
    /** Apply a (normalized) configuration; resets the session when the account changed. */
    configure(newConfig) {
      const accountChanged =
        newConfig.email !== config.email || newConfig.password !== config.password;
      config = newConfig;
      if (accountChanged || (!client && hasCredentials(config))) {
        client = hasCredentials(config)
          ? createClient({ email: config.email, password: config.password })
          : null;
        stations = [];
        memory.clear();
        lastRefreshAt = null;
        lastError = null;
      }
      // Force the next read to re-publish the devices (units may have changed)
      // and the connection status.
      devicesSignature = null;
      lastStatusKey = null;
    },

    /** Start (or restart) the periodic reads, the first one right away. */
    start() {
      running = true;
      devicesSignature = null;
      lastStatusKey = null;
      schedule(0);
    },

    stop() {
      running = false;
      schedule(0);
    },

    refresh,

    /** Re-publish the discovered devices (Gladys' scan button). */
    async scan() {
      devicesSignature = null;
      await refresh({ emitEvents: false });
    },

    getConfig: () => config,
    now: () => now(),
    getStations: () => stations,
    getStatus: () => ({
      configured: client !== null,
      lastRefreshAt,
      lastError,
    }),
    summary,
  };
}
