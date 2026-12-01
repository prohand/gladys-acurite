// -----------------------------------------------------------------------------
// Device registry.
//
// The AcuRite devices are not known in advance: they are the devices of the
// hubs of the My AcuRite account, read from the cloud (src/service.js). This
// module turns that list of sensors into the payloads Gladys expects. One
// device type only: src/devices/station.js.
// -----------------------------------------------------------------------------

import { DEVICE_TRANSPORTS } from '@gladysassistant/integration-sdk';
import { buildDevice, buildStates, isOnline, stationIds } from './station.js';

/** The discovery payload: one Gladys device per AcuRite sensor. */
export function buildDiscoveredDevices(gladys, stations, config) {
  return stations.map((station) => buildDevice(gladys, station, config));
}

/** Every state to publish for the given sensors. */
export function buildAllStates(gladys, stations, config) {
  return stations.flatMap((station) => buildStates(gladys, station, config));
}

/** The AcuRite sensor behind a Gladys device external_id, or undefined. */
export function findStation(gladys, stations, externalId) {
  return stations.find((station) => stationIds(gladys, station).device === externalId);
}

/**
 * The transport badge of each sensor: always the cloud, `unreachable` when
 * My AcuRite cannot be reached or the sensor stopped reporting to its hub.
 * @param {boolean} cloudReachable whether the last read of My AcuRite worked
 */
export function buildTransportEntries(gladys, stations, config, cloudReachable, now = Date.now()) {
  return stations.map((station) => {
    const reachable = cloudReachable && isOnline(station, config, now) !== false;
    return {
      external_id: stationIds(gladys, station).device,
      transport: reachable ? DEVICE_TRANSPORTS.CLOUD : DEVICE_TRANSPORTS.UNREACHABLE,
    };
  });
}
