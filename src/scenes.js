// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), registered by index.js with
// `gladys.onSceneAction(key, ...)`. Each handler receives
// `{ gladys, service, fields }` — `fields` RESOLVED by the core — and returns
// the declared `outputs` (scalars only).
//
// The scene TRIGGERS (`lightning_detected`, `station_status_changed`) are
// fired by the periodic read, see src/service.js. A read asked by a scene
// never fires them itself: a scene bound to the event would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { findStation } from './devices/index.js';
import { isBatteryLow, isOnline } from './devices/station.js';
import { stationSummary, valueOf } from './summary.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read My AcuRite now instead of waiting for the next refresh.
  async refresh_stations({ service }) {
    logger.info('Scene action refresh_stations');
    const { stations, offline } = await service.refresh({ emitEvents: false });
    return { stations, offline };
  },

  // The last values of one sensor, for a message or a condition of the scene.
  async get_station_summary({ gladys, service, fields }) {
    logger.info(`Scene action get_station_summary <- ${fields.device}`);
    let station = findStation(gladys, service.getStations(), fields.device);
    if (!station && service.getStatus().lastRefreshAt === null) {
      // Nothing read yet (the integration just started): read once.
      await service.refresh({ emitEvents: false });
      station = findStation(gladys, service.getStations(), fields.device);
    }
    if (!station) {
      throw new Error(`Unknown AcuRite sensor ${fields.device}`);
    }
    const config = service.getConfig();
    const outputs = {
      summary: stationSummary(station, config),
      online: isOnline(station, config, service.now()) !== false,
      battery_low: isBatteryLow(station),
      last_check_in: station.lastCheckIn ?? '',
    };
    // A value the sensor does not measure is left out rather than sent as 0.
    for (const key of ['temperature', 'humidity', 'wind_speed', 'rainfall', 'pressure']) {
      const value = valueOf(station, key, config);
      if (value !== null) {
        outputs[key] = value;
      }
    }
    return outputs;
  },
};
