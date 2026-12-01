import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  QUANTITIES,
  SENSOR_DEFINITIONS,
  convertReading,
  findSensorDefinition,
  isLightningCountSensor,
  normalizeSensorKey,
  parseReading,
} from '../src/acurite/sensors.js';

test('normalizeSensorKey turns codes and names into snake_case', () => {
  assert.equal(normalizeSensorKey('Wind Speed'), 'wind_speed');
  assert.equal(normalizeSensorKey('WindSpeedAvg'), 'wind_speed_avg');
  assert.equal(normalizeSensorKey(' UV Index '), 'uv_index');
  assert.equal(normalizeSensorKey(undefined), '');
});

test('sensors are recognized by code, then by name', () => {
  assert.equal(findSensorDefinition({ sensor_code: 'Barometric Pressure' }).key, 'pressure');
  assert.equal(
    findSensorDefinition({ sensor_code: 'X1', sensor_name: 'Dew Point' }).key,
    'dew_point',
  );
  assert.equal(findSensorDefinition({ sensor_code: 'Interference' }), undefined);
  assert.ok(isLightningCountSensor({ sensor_name: 'Lightning Strike Count' }));
});

test('feature keys are unique (they are part of the external ids)', () => {
  const keys = SENSOR_DEFINITIONS.map((definition) => definition.key);
  assert.equal(new Set(keys).size, keys.length);
  const aliases = SENSOR_DEFINITIONS.flatMap((definition) => definition.aliases);
  assert.equal(new Set(aliases).size, aliases.length, 'an alias maps to one sensor only');
});

test('parseReading accepts numeric strings only', () => {
  assert.equal(parseReading('66.3'), 66.3);
  assert.equal(parseReading('1,5'), 1.5);
  assert.equal(parseReading(4), 4);
  assert.equal(parseReading(''), null);
  assert.equal(parseReading('--'), null);
  assert.equal(parseReading(null), null);
});

test('temperatures are converted between °F and °C', () => {
  assert.equal(convertReading(QUANTITIES.TEMPERATURE, 68, 'F', 'metric'), 20);
  assert.equal(convertReading(QUANTITIES.TEMPERATURE, 20, '°C', 'imperial'), 68);
  assert.equal(convertReading(QUANTITIES.TEMPERATURE, 20.5, 'C', 'metric'), 20.5);
});

test('pressure is always published in hPa', () => {
  assert.equal(convertReading(QUANTITIES.PRESSURE, 29.92, 'inHg', 'metric'), 1013.2);
  assert.equal(convertReading(QUANTITIES.PRESSURE, 29.92, 'inHg', 'imperial'), 1013.2);
  assert.equal(convertReading(QUANTITIES.PRESSURE, 1012, 'mb', 'metric'), 1012);
});

test('speeds, rain and distances follow the unit system', () => {
  assert.equal(convertReading(QUANTITIES.SPEED, 10, 'mph', 'metric'), 16.1);
  assert.equal(convertReading(QUANTITIES.SPEED, 10, 'mph', 'imperial'), 10);
  assert.equal(convertReading(QUANTITIES.SPEED, 5, 'm/s', 'metric'), 18);
  assert.equal(convertReading(QUANTITIES.RAIN, 0.12, 'in', 'metric'), 3);
  assert.equal(convertReading(QUANTITIES.RAIN, 3, 'mm', 'imperial'), 0.12);
  assert.equal(convertReading(QUANTITIES.DISTANCE, 6, 'mi', 'metric'), 9.7);
  assert.equal(convertReading(QUANTITIES.DISTANCE, 10, 'km', 'imperial'), 6.2);
});

test('an unknown unit gives no value rather than a wrong one', () => {
  assert.equal(convertReading(QUANTITIES.TEMPERATURE, 20, 'K?', 'metric'), null);
  assert.equal(convertReading(QUANTITIES.SPEED, 20, '', 'metric'), null);
  assert.equal(convertReading(QUANTITIES.TEMPERATURE, null, 'C', 'metric'), null);
});

test('unit-free quantities are rounded only', () => {
  assert.equal(convertReading(QUANTITIES.UV, 3.4, '', 'metric'), 3);
  assert.equal(convertReading(QUANTITIES.DIRECTION, 370, '°', 'metric'), 10);
  assert.equal(convertReading(QUANTITIES.HUMIDITY, 54, '%', 'imperial'), 54);
});
