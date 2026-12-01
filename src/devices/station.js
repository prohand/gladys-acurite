// -----------------------------------------------------------------------------
// Device type: ACURITE SENSOR
//
// One Gladys device per device of a My AcuRite hub: the 5-in-1 / Atlas / Iris
// outdoor station, an indoor or tower sensor, a lightning detector... Its
// features are the readings it reports (temperature, humidity, wind...), plus
// its low battery flag and its signal strength. Every feature is read-only.
//
// The platform id is the AcuRite device `id`, stable for the life of the
// device in the account: the device names are labels the user can rename in
// My AcuRite, never ids.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import {
  QUANTITIES,
  SENSOR_DEFINITIONS,
  convertReading,
  findSensorDefinition,
  isLightningCountSensor,
  parseReading,
} from '../acurite/sensors.js';

// External id type: forever (devices, history, scenes and dashboards hang on it).
export const DEVICE_TYPE = 'sensor';

// Feature keys of the device-level values (the sensor keys are in sensors.js).
export const FEATURE = {
  BATTERY_LOW: 'battery_low',
  SIGNAL: 'signal',
};

const SENSOR_DEFINITION_BY_KEY = new Map(SENSOR_DEFINITIONS.map((d) => [d.key, d]));

// AcuRite reports the signal as bars, 0 (lost) to 5 (excellent).
const SIGNAL_MAX = 5;

// The 16 compass points, for a wind direction sent as "SW" rather than degrees.
const COMPASS_POINTS = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
];

/** Degrees -> 16-point compass abbreviation ("SW"). */
export function compassPoint(degrees) {
  const index = Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16;
  return COMPASS_POINTS[index];
}

// Feature shape per quantity and unit system. `min`/`max` are the real range
// of the quantity (Gladys stores them NOT NULL).
function quantitySpec(quantity, metric) {
  const CATEGORIES = DEVICE_FEATURE_CATEGORIES;
  const TYPES = DEVICE_FEATURE_TYPES;
  const UNITS = DEVICE_FEATURE_UNITS;
  switch (quantity) {
    case QUANTITIES.TEMPERATURE:
      return {
        category: CATEGORIES.TEMPERATURE_SENSOR,
        type: TYPES.SENSOR.DECIMAL,
        unit: metric ? UNITS.CELSIUS : UNITS.FAHRENHEIT,
        min: metric ? -50 : -58,
        max: metric ? 70 : 158,
      };
    case QUANTITIES.HUMIDITY:
      return {
        category: CATEGORIES.HUMIDITY_SENSOR,
        type: TYPES.SENSOR.DECIMAL,
        unit: UNITS.PERCENT,
        min: 0,
        max: 100,
      };
    case QUANTITIES.PRESSURE:
      return {
        category: CATEGORIES.PRESSURE_SENSOR,
        type: TYPES.SENSOR.DECIMAL,
        unit: UNITS.HECTO_PASCAL,
        min: 800,
        max: 1100,
      };
    case QUANTITIES.SPEED:
      return {
        category: CATEGORIES.SPEED_SENSOR,
        type: TYPES.SPEED_SENSOR.DECIMAL,
        unit: metric ? UNITS.KILOMETER_PER_HOUR : UNITS.MILE_PER_HOUR,
        min: 0,
        max: metric ? 300 : 190,
      };
    case QUANTITIES.DIRECTION:
      return {
        category: CATEGORIES.ANGLE_SENSOR,
        type: TYPES.SENSOR.INTEGER,
        unit: UNITS.DEGREE,
        min: 0,
        max: 360,
      };
    case QUANTITIES.RAIN:
      return {
        category: CATEGORIES.PRECIPITATION_SENSOR,
        type: TYPES.PRECIPITATION_SENSOR.DECIMAL,
        unit: metric ? UNITS.MM : UNITS.INCH,
        min: 0,
        max: metric ? 1000 : 40,
      };
    case QUANTITIES.UV:
      return {
        category: CATEGORIES.UV_SENSOR,
        type: TYPES.UV_SENSOR.INTEGER,
        unit: UNITS.UV_INDEX,
        min: 0,
        max: 16,
      };
    case QUANTITIES.LIGHT:
      return {
        category: CATEGORIES.LIGHT_SENSOR,
        type: TYPES.SENSOR.DECIMAL,
        unit: UNITS.LUX,
        min: 0,
        max: 200000,
      };
    case QUANTITIES.DISTANCE:
      return {
        category: CATEGORIES.DISTANCE_SENSOR,
        type: TYPES.SENSOR.DECIMAL,
        unit: metric ? UNITS.KM : UNITS.MILE,
        min: 0,
        max: metric ? 65 : 40,
      };
    default:
      throw new Error(`Unknown quantity ${quantity}`);
  }
}

// Battery as reported by My AcuRite: "Normal" / "Low". Null when unknown.
function batteryLowValue(batteryLevel) {
  if (typeof batteryLevel !== 'string' || batteryLevel === '') {
    return null;
  }
  const level = batteryLevel.toLowerCase();
  if (level.includes('low') || level.includes('replace')) {
    return 1;
  }
  return ['normal', 'ok', 'good', 'full'].includes(level) ? 0 : null;
}

/**
 * Turn the dashboard of one hub into the list of its sensors, in an internal
 * shape that no longer depends on the API field names.
 * @param {{ id: string|number, name?: string }} hub entry of `account_hubs`
 * @param {object} dashboard answer of `/dashboard/hubs/{hub}`
 */
export function parseHubDashboard(hub, dashboard) {
  const hubId = String(hub?.id ?? dashboard?.id ?? '');
  const hubName = dashboard?.name ?? hub?.name ?? 'AcuRite';
  const devices = Array.isArray(dashboard?.devices) ? dashboard.devices : [];
  return devices
    .filter((device) => device && device.id !== undefined && device.id !== null)
    .map((device) => {
      // `wired_sensors` is missing on most stations, and lists can hold nulls.
      const apiSensors = [device.sensors, device.wired_sensors]
        .flatMap((list) => (Array.isArray(list) ? list : []))
        .filter((sensor) => sensor && typeof sensor === 'object');
      const readings = [];
      let lightningCount = null;
      for (const sensor of apiSensors) {
        if (isLightningCountSensor(sensor)) {
          lightningCount = parseReading(sensor.last_reading_value);
          continue;
        }
        const definition = findSensorDefinition(sensor);
        if (!definition || readings.some((reading) => reading.key === definition.key)) {
          continue;
        }
        let value = parseReading(sensor.last_reading_value);
        const abbreviation = sensor.wind_direction?.abbreviation ?? null;
        if (definition.quantity === QUANTITIES.DIRECTION && value === null) {
          const index = COMPASS_POINTS.indexOf(String(abbreviation ?? sensor.last_reading_value));
          value = index === -1 ? null : index * 22.5;
        }
        readings.push({
          key: definition.key,
          definition,
          value,
          unit: sensor.chart_unit ?? sensor.display_unit ?? '',
          abbreviation,
        });
      }
      return {
        id: String(device.id),
        hubId,
        hubName,
        timezone: dashboard?.timezone ?? null,
        name: device.name || device.model_code || `AcuRite ${device.id}`,
        model: device.model_code ?? null,
        battery: device.battery_level ?? null,
        signal: parseReading(device.signal_strength),
        lastCheckIn: device.last_check_in_at ?? null,
        readings,
        lightningCount,
      };
    });
}

export function stationIds(gladys, station) {
  return gladys.externalIds(DEVICE_TYPE, station.id);
}

/** The feature of a reading key, as published (useful to the widget). */
export function featureSpec(key, config) {
  const definition = SENSOR_DEFINITION_BY_KEY.get(key);
  return definition ? quantitySpec(definition.quantity, config.units !== 'imperial') : undefined;
}

/** The discovery payload of one AcuRite sensor. */
export function buildDevice(gladys, station, config) {
  const ids = stationIds(gladys, station);
  const metric = config.units !== 'imperial';
  const features = station.readings.map(({ key, definition }) => ({
    name: definition.name,
    external_id: ids.feature(key),
    ...quantitySpec(definition.quantity, metric),
    read_only: true,
    has_feedback: false,
    keep_history: true,
  }));
  if (batteryLowValue(station.battery) !== null) {
    features.push({
      name: 'Low battery',
      external_id: ids.feature(FEATURE.BATTERY_LOW),
      category: DEVICE_FEATURE_CATEGORIES.BATTERY_LOW,
      type: DEVICE_FEATURE_TYPES.BATTERY_LOW.BINARY,
      min: 0,
      max: 1,
      read_only: true,
      has_feedback: false,
      keep_history: true,
    });
  }
  if (station.signal !== null) {
    features.push({
      name: 'Signal strength',
      external_id: ids.feature(FEATURE.SIGNAL),
      category: DEVICE_FEATURE_CATEGORIES.SIGNAL,
      type: DEVICE_FEATURE_TYPES.SIGNAL.QUALITY,
      min: 0,
      max: SIGNAL_MAX,
      read_only: true,
      has_feedback: false,
      keep_history: false,
    });
  }
  const params = [{ name: 'hub', value: station.hubName }];
  if (station.model) {
    params.push({ name: 'model', value: station.model });
  }
  return {
    name: station.name,
    external_id: ids.device,
    // Refreshed by the integration's own timer (src/service.js): the cloud is
    // read once per hub for all its sensors, not once per Gladys device.
    should_poll: false,
    params,
    features,
  };
}

/** The current value of one reading, in the configured units (or null). */
export function readingValue(reading, config) {
  return convertReading(reading.definition.quantity, reading.value, reading.unit, config.units);
}

/** The states to publish for one AcuRite sensor (unknown values left out). */
export function buildStates(gladys, station, config) {
  const ids = stationIds(gladys, station);
  const states = station.readings
    .map((reading) => ({
      device_feature_external_id: ids.feature(reading.key),
      state: readingValue(reading, config),
    }))
    .filter(({ state }) => state !== null);
  const batteryLow = batteryLowValue(station.battery);
  if (batteryLow !== null) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.BATTERY_LOW),
      state: batteryLow,
    });
  }
  if (station.signal !== null) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.SIGNAL),
      state: Math.min(SIGNAL_MAX, Math.max(0, Math.round(station.signal))),
    });
  }
  return states;
}

/** Whether the battery of the sensor is reported low. */
export function isBatteryLow(station) {
  return batteryLowValue(station.battery) === 1;
}

/**
 * Whether the sensor reported recently: true, false, or null when My AcuRite
 * gives no check-in time.
 */
export function isOnline(station, config, now = Date.now()) {
  const checkIn = Date.parse(station.lastCheckIn ?? '');
  if (!Number.isFinite(checkIn)) {
    return null;
  }
  return now - checkIn <= config.offline_after * 60 * 1000;
}
