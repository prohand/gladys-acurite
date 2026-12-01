import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_UNITS,
  DEVICE_TRANSPORTS,
} from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  buildAllStates,
  buildDiscoveredDevices,
  buildTransportEntries,
  findStation,
} from '../src/devices/index.js';
import { compassPoint, isOnline, parseHubDashboard } from '../src/devices/station.js';
import { normalizeConfig } from '../src/config.js';
import { DASHBOARD, NOW, TEST_CONFIG } from './helpers.js';

const gladys = createFakeGladys();
const stations = parseHubDashboard({ id: 4321, name: 'Home' }, DASHBOARD);
const imperial = normalizeConfig({ ...TEST_CONFIG, units: 'imperial' });

const featureOf = (device, key) =>
  device.features.find((feature) => feature.external_id.endsWith(`:${key}`));

test('every device of the hub becomes a sensor, recognized sensors only', () => {
  assert.equal(stations.length, 2);
  const [backyard, bath] = stations;
  assert.equal(backyard.id, '987654');
  assert.equal(backyard.name, 'Backyard');
  assert.equal(backyard.hubName, 'Home');
  assert.equal(backyard.lightningCount, 2);
  assert.deepEqual(
    backyard.readings.map((reading) => reading.key),
    [
      'temperature',
      'humidity',
      'dew_point',
      'pressure',
      'wind_speed',
      'wind_speed_average',
      'wind_direction',
      'rainfall',
      'uv_index',
      'light_intensity',
      'lightning_distance',
    ],
  );
  assert.deepEqual(
    bath.readings.map((reading) => reading.key),
    ['temperature', 'humidity'],
  );
});

test('a dashboard without devices gives no sensor', () => {
  assert.deepEqual(parseHubDashboard({ id: 1 }, {}), []);
  assert.deepEqual(parseHubDashboard({ id: 1 }, { devices: [null, { name: 'no id' }] }), []);
});

test('external ids are built from the AcuRite device id, never from its name', () => {
  const [backyard] = buildDiscoveredDevices(gladys, stations, TEST_CONFIG);
  assert.equal(backyard.external_id, gladys.externalIds('sensor', '987654').device);
  assert.equal(
    featureOf(backyard, 'temperature').external_id,
    gladys.externalIds('sensor', '987654').feature('temperature'),
  );
  const renamed = parseHubDashboard(
    { id: 4321 },
    {
      ...DASHBOARD,
      devices: [{ ...DASHBOARD.devices[0], name: 'Garden' }],
    },
  );
  assert.equal(
    buildDiscoveredDevices(gladys, renamed, TEST_CONFIG)[0].external_id,
    backyard.external_id,
  );
});

test('Gladys accepts the discovery payload', async () => {
  const fresh = createFakeGladys();
  for (const config of [TEST_CONFIG, imperial]) {
    await fresh.publishDiscoveredDevices(buildDiscoveredDevices(fresh, stations, config));
    assert.equal(fresh.fake.discoveredDevices.length, 2);
  }
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const config of [TEST_CONFIG, imperial]) {
    for (const device of buildDiscoveredDevices(gladys, stations, config)) {
      assert.equal(device.should_poll, false, 'read by the integration timer, not polled');
      for (const feature of device.features) {
        const where = `${device.name} / ${feature.name ?? feature.external_id}`;
        assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
        assert.ok(Number.isFinite(feature.min), `${where}: min must be a finite number`);
        assert.ok(Number.isFinite(feature.max), `${where}: max must be a finite number`);
        assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
        assert.equal(feature.read_only, true, `${where}: sensors are read-only`);
        assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
      }
    }
  }
});

test('the features follow the configured unit system', () => {
  const [metricBackyard] = buildDiscoveredDevices(gladys, stations, TEST_CONFIG);
  const [imperialBackyard] = buildDiscoveredDevices(gladys, stations, imperial);
  assert.equal(featureOf(metricBackyard, 'temperature').unit, DEVICE_FEATURE_UNITS.CELSIUS);
  assert.equal(featureOf(imperialBackyard, 'temperature').unit, DEVICE_FEATURE_UNITS.FAHRENHEIT);
  assert.equal(
    featureOf(metricBackyard, 'wind_speed').unit,
    DEVICE_FEATURE_UNITS.KILOMETER_PER_HOUR,
  );
  assert.equal(featureOf(imperialBackyard, 'rainfall').unit, DEVICE_FEATURE_UNITS.INCH);
  assert.equal(featureOf(imperialBackyard, 'pressure').unit, DEVICE_FEATURE_UNITS.HECTO_PASCAL);
  assert.equal(
    featureOf(metricBackyard, 'battery_low').category,
    DEVICE_FEATURE_CATEGORIES.BATTERY_LOW,
  );
  assert.equal(featureOf(metricBackyard, 'signal').category, DEVICE_FEATURE_CATEGORIES.SIGNAL);
});

test('the states are converted, and unknown values left out', async () => {
  const states = buildAllStates(gladys, stations, TEST_CONFIG);
  const stateOf = (deviceId, key) =>
    states.find(
      (state) =>
        state.device_feature_external_id === gladys.externalIds('sensor', deviceId).feature(key),
    )?.state;
  assert.equal(stateOf('987654', 'temperature'), 20);
  assert.equal(stateOf('987654', 'pressure'), 1013.2);
  assert.equal(stateOf('987654', 'wind_speed'), 16.1);
  assert.equal(stateOf('987654', 'wind_direction'), 225);
  assert.equal(stateOf('987654', 'rainfall'), 3);
  assert.equal(stateOf('987654', 'uv_index'), 3);
  assert.equal(stateOf('987654', 'battery_low'), 0);
  assert.equal(stateOf('987654', 'signal'), 4);
  assert.equal(stateOf('123456', 'temperature'), 20.5);
  assert.equal(stateOf('123456', 'humidity'), undefined, 'an empty reading is not published');
  assert.equal(stateOf('123456', 'battery_low'), 1);
  // Gladys accepts them.
  const fresh = createFakeGladys();
  await fresh.publishStates(buildAllStates(fresh, stations, TEST_CONFIG));
});

test('a sensor is online while it reports within the configured delay', () => {
  const [backyard] = stations;
  assert.equal(isOnline(backyard, TEST_CONFIG, NOW), true);
  assert.equal(isOnline(backyard, TEST_CONFIG, NOW + 3 * 60 * 60 * 1000), false);
  assert.equal(isOnline({ lastCheckIn: null }, TEST_CONFIG, NOW), null);
});

test('the transport badge is cloud, or unreachable when the sensor or the cloud is down', () => {
  const entries = buildTransportEntries(gladys, stations, TEST_CONFIG, true, NOW);
  assert.deepEqual(
    entries.map((entry) => entry.transport),
    [DEVICE_TRANSPORTS.CLOUD, DEVICE_TRANSPORTS.CLOUD],
  );
  const later = buildTransportEntries(
    gladys,
    stations,
    TEST_CONFIG,
    true,
    NOW + 3 * 60 * 60 * 1000,
  );
  assert.ok(later.every((entry) => entry.transport === DEVICE_TRANSPORTS.UNREACHABLE));
  const down = buildTransportEntries(gladys, stations, TEST_CONFIG, false, NOW);
  assert.ok(down.every((entry) => entry.transport === DEVICE_TRANSPORTS.UNREACHABLE));
});

test('findStation finds a sensor from its Gladys external id', () => {
  const id = gladys.externalIds('sensor', '123456').device;
  assert.equal(findStation(gladys, stations, id).name, 'Small Bath');
  assert.equal(findStation(gladys, stations, 'ext:test-integration:sensor:0'), undefined);
});

test('compassPoint names the 16 directions', () => {
  assert.equal(compassPoint(0), 'N');
  assert.equal(compassPoint(225), 'SW');
  assert.equal(compassPoint(350), 'N');
  assert.equal(compassPoint(22.5), 'NNE');
});
