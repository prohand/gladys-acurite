// -----------------------------------------------------------------------------
// AcuRite sensor catalog and unit conversions.
//
// Each device of a My AcuRite hub dashboard lists its `sensors` (and, on some
// stations, `wired_sensors`) as
//   { sensor_code, sensor_name, last_reading_value: "66.3", chart_unit: "F" }
// The values are strings, in the display units chosen in My AcuRite. This
// module recognizes the sensors Gladys can represent and converts their value
// into the unit system configured in Gladys.
// -----------------------------------------------------------------------------

/**
 * Normalize a sensor code or name into a snake_case key:
 * "Wind Speed" -> "wind_speed", "WindSpeedAvg" -> "wind_speed_avg".
 */
export function normalizeSensorKey(text) {
  return String(text ?? '')
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

// The quantities, each with its target unit per system. The unit keys are
// resolved to the SDK constants by src/devices/station.js.
export const QUANTITIES = {
  TEMPERATURE: 'temperature',
  HUMIDITY: 'humidity',
  PRESSURE: 'pressure',
  SPEED: 'speed',
  DIRECTION: 'direction',
  RAIN: 'rain',
  UV: 'uv',
  LIGHT: 'light',
  DISTANCE: 'distance',
};

// The recognized sensors. `key` is the feature key in Gladys: it is part of
// the feature external_id, so it is forever. `aliases` are the normalized
// codes and names My AcuRite uses for it.
export const SENSOR_DEFINITIONS = [
  {
    key: 'temperature',
    name: 'Temperature',
    quantity: QUANTITIES.TEMPERATURE,
    aliases: ['temperature', 'temp'],
  },
  {
    key: 'humidity',
    name: 'Humidity',
    quantity: QUANTITIES.HUMIDITY,
    aliases: ['humidity', 'relative_humidity'],
  },
  {
    key: 'dew_point',
    name: 'Dew point',
    quantity: QUANTITIES.TEMPERATURE,
    aliases: ['dew_point', 'dewpoint'],
  },
  {
    key: 'feels_like',
    name: 'Feels like',
    quantity: QUANTITIES.TEMPERATURE,
    aliases: ['feels_like', 'feelslike'],
  },
  {
    key: 'heat_index',
    name: 'Heat index',
    quantity: QUANTITIES.TEMPERATURE,
    aliases: ['heat_index', 'heatindex'],
  },
  {
    key: 'wind_chill',
    name: 'Wind chill',
    quantity: QUANTITIES.TEMPERATURE,
    aliases: ['wind_chill', 'windchill'],
  },
  {
    key: 'pressure',
    name: 'Barometric pressure',
    quantity: QUANTITIES.PRESSURE,
    aliases: ['barometric_pressure', 'pressure', 'baro', 'barometer'],
  },
  {
    key: 'wind_speed',
    name: 'Wind speed',
    quantity: QUANTITIES.SPEED,
    aliases: ['wind_speed', 'windspeed'],
  },
  {
    key: 'wind_speed_average',
    name: 'Average wind speed',
    quantity: QUANTITIES.SPEED,
    aliases: ['wind_speed_average', 'wind_speed_avg', 'average_wind_speed', 'avg_wind_speed'],
  },
  {
    key: 'wind_gust',
    name: 'Wind gust',
    quantity: QUANTITIES.SPEED,
    aliases: ['wind_gust', 'wind_gusts', 'gust'],
  },
  {
    key: 'wind_direction',
    name: 'Wind direction',
    quantity: QUANTITIES.DIRECTION,
    aliases: ['wind_direction', 'winddirection'],
  },
  {
    key: 'rainfall',
    name: 'Rainfall',
    quantity: QUANTITIES.RAIN,
    aliases: ['rainfall', 'rain', 'rain_today'],
  },
  {
    key: 'uv_index',
    name: 'UV index',
    quantity: QUANTITIES.UV,
    aliases: ['uv_index', 'uv', 'ultraviolet_index'],
  },
  {
    key: 'light_intensity',
    name: 'Light intensity',
    quantity: QUANTITIES.LIGHT,
    aliases: ['light_intensity', 'light'],
  },
  {
    key: 'lightning_distance',
    name: 'Last lightning strike distance',
    quantity: QUANTITIES.DISTANCE,
    aliases: ['lightning_last_strike_distance', 'last_strike_distance', 'lightning_distance'],
  },
];

// Not a feature: the strike counter feeds the `lightning_detected` trigger.
const LIGHTNING_COUNT_ALIASES = ['lightning_strike_count', 'lightning_strikes', 'strike_count'];

const DEFINITION_BY_ALIAS = new Map(
  SENSOR_DEFINITIONS.flatMap((definition) =>
    definition.aliases.map((alias) => [alias, definition]),
  ),
);

/** The definition matching an API sensor (by its code, then its name), or undefined. */
export function findSensorDefinition(sensor) {
  return (
    DEFINITION_BY_ALIAS.get(normalizeSensorKey(sensor?.sensor_code)) ??
    DEFINITION_BY_ALIAS.get(normalizeSensorKey(sensor?.sensor_name))
  );
}

export function isLightningCountSensor(sensor) {
  return [sensor?.sensor_code, sensor?.sensor_name].some((text) =>
    LIGHTNING_COUNT_ALIASES.includes(normalizeSensorKey(text)),
  );
}

/** A reading as a finite number, or null ("", "--", null...). */
export function parseReading(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.'));
  return Number.isFinite(number) ? number : null;
}

// Normalize an AcuRite unit label: "°F" -> "f", "km/h" -> "km/h", "inHg" -> "inhg".
const normalizeUnit = (unit) =>
  String(unit ?? '')
    .replace(/°|º/g, '')
    .replace(/\s+/g, '')
    .toLowerCase();

// Factor to a base unit, per quantity: Celsius is handled apart (offset).
const PRESSURE_TO_HPA = {
  inhg: 33.8639,
  hpa: 1,
  mb: 1,
  mbar: 1,
  millibar: 1,
  kpa: 10,
  mmhg: 1.33322,
};
const SPEED_TO_KMH = {
  mph: 1.609344,
  'km/h': 1,
  kph: 1,
  kmh: 1,
  kmph: 1,
  'm/s': 3.6,
  mps: 3.6,
  knots: 1.852,
  knot: 1.852,
  kn: 1.852,
  kt: 1.852,
  kts: 1.852,
};
const LENGTH_TO_MM = { in: 25.4, inch: 25.4, inches: 25.4, '"': 25.4, mm: 1, cm: 10 };
const DISTANCE_TO_KM = { mi: 1.609344, mile: 1.609344, miles: 1.609344, km: 1 };
const MPH_IN_KMH = 1.609344;
const INCH_IN_MM = 25.4;

const round = (value, decimals) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

/**
 * Convert a reading into the configured unit system.
 * @param {string} quantity one of QUANTITIES
 * @param {number} value parsed reading
 * @param {string} unit AcuRite `chart_unit`
 * @param {'metric'|'imperial'} system
 * @returns {number|null} null when the unit is not recognized: better no value
 *   than a value in the wrong unit in the Gladys history.
 */
export function convertReading(quantity, value, unit, system) {
  if (value === null) {
    return null;
  }
  const from = normalizeUnit(unit);
  const metric = system !== 'imperial';
  switch (quantity) {
    case QUANTITIES.TEMPERATURE: {
      let celsius;
      if (from === 'c' || from === 'celsius') {
        celsius = value;
      } else if (from === 'f' || from === 'fahrenheit') {
        celsius = ((value - 32) * 5) / 9;
      } else {
        return null;
      }
      return round(metric ? celsius : (celsius * 9) / 5 + 32, 1);
    }
    case QUANTITIES.PRESSURE: {
      // Gladys has no inHg unit: pressure is published in hPa in both systems.
      const factor = PRESSURE_TO_HPA[from];
      return factor === undefined ? null : round(value * factor, 1);
    }
    case QUANTITIES.SPEED: {
      const factor = SPEED_TO_KMH[from];
      if (factor === undefined) {
        return null;
      }
      const kmh = value * factor;
      return round(metric ? kmh : kmh / MPH_IN_KMH, 1);
    }
    case QUANTITIES.RAIN: {
      const factor = LENGTH_TO_MM[from];
      if (factor === undefined) {
        return null;
      }
      const mm = value * factor;
      return metric ? round(mm, 1) : round(mm / INCH_IN_MM, 2);
    }
    case QUANTITIES.DISTANCE: {
      const factor = DISTANCE_TO_KM[from];
      if (factor === undefined) {
        return null;
      }
      const km = value * factor;
      return round(metric ? km : km / MPH_IN_KMH, 1);
    }
    case QUANTITIES.UV:
      return Math.round(value);
    case QUANTITIES.DIRECTION:
      return Math.round(((value % 360) + 360) % 360);
    default:
      // Humidity, light: the same unit everywhere.
      return round(value, 1);
  }
}
