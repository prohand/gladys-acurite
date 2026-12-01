// -----------------------------------------------------------------------------
// Human-readable values of an AcuRite sensor, shared by the dashboard widget
// and the `get_station_summary` scene action. Numbers and unit symbols only,
// so the text reads the same in every language.
// -----------------------------------------------------------------------------

import { QUANTITIES } from './acurite/sensors.js';
import { compassPoint, readingValue } from './devices/station.js';

const UNIT_SYMBOLS = {
  metric: {
    [QUANTITIES.TEMPERATURE]: '°C',
    [QUANTITIES.SPEED]: 'km/h',
    [QUANTITIES.RAIN]: 'mm',
    [QUANTITIES.DISTANCE]: 'km',
  },
  imperial: {
    [QUANTITIES.TEMPERATURE]: '°F',
    [QUANTITIES.SPEED]: 'mph',
    [QUANTITIES.RAIN]: 'in',
    [QUANTITIES.DISTANCE]: 'mi',
  },
  common: {
    [QUANTITIES.HUMIDITY]: '%',
    [QUANTITIES.PRESSURE]: 'hPa',
    [QUANTITIES.DIRECTION]: '°',
    [QUANTITIES.UV]: 'UV',
    [QUANTITIES.LIGHT]: 'lx',
  },
};

/** The unit symbol of a quantity in the configured system ("°C", "mph"...). */
export function unitSymbol(quantity, config) {
  return UNIT_SYMBOLS[config.units]?.[quantity] ?? UNIT_SYMBOLS.common[quantity] ?? '';
}

export function findReading(station, key) {
  return station.readings.find((reading) => reading.key === key);
}

/** The converted value of a reading key, or null. */
export function valueOf(station, key, config) {
  const reading = findReading(station, key);
  return reading ? readingValue(reading, config) : null;
}

/** The wind direction as a compass point ("SW"), or null. */
export function windDirectionLabel(station, config) {
  const reading = findReading(station, 'wind_direction');
  if (!reading) {
    return null;
  }
  if (reading.abbreviation) {
    return String(reading.abbreviation);
  }
  const degrees = readingValue(reading, config);
  return degrees === null ? null : compassPoint(degrees);
}

/**
 * A one-line summary of the sensor: "21.3 °C · 54 % · SW 12 km/h · 1013.2 hPa".
 * Empty string when the sensor reports nothing Gladys knows.
 */
export function stationSummary(station, config) {
  const parts = [];
  const temperature = valueOf(station, 'temperature', config);
  if (temperature !== null) {
    parts.push(`${temperature} ${unitSymbol(QUANTITIES.TEMPERATURE, config)}`);
  }
  const humidity = valueOf(station, 'humidity', config);
  if (humidity !== null) {
    parts.push(`${humidity} %`);
  }
  const windSpeed = valueOf(station, 'wind_speed', config);
  if (windSpeed !== null) {
    const direction = windDirectionLabel(station, config);
    const speed = `${windSpeed} ${unitSymbol(QUANTITIES.SPEED, config)}`;
    parts.push(direction ? `${direction} ${speed}` : speed);
  }
  const pressure = valueOf(station, 'pressure', config);
  if (pressure !== null) {
    parts.push(`${pressure} hPa`);
  }
  const rainfall = valueOf(station, 'rainfall', config);
  if (rainfall !== null) {
    parts.push(`${rainfall} ${unitSymbol(QUANTITIES.RAIN, config)}`);
  }
  return parts.join(' · ');
}
