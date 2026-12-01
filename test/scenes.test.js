import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { SCENE_TRIGGERS } from '../src/service.js';
import { TEST_CONFIG, createTestService } from './helpers.js';
import { normalizeConfig } from '../src/config.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function assertDeclaredOutputs(key, outputs) {
  const declared = keysOf(declarationOf('scene_actions', key).outputs);
  for (const [name, value] of Object.entries(outputs)) {
    assert.ok(declared.includes(name), `output "${name}" is not declared, the core would drop it`);
    assert.ok(value === null || typeof value !== 'object', `output "${name}" must be a scalar`);
  }
}

// Every scene event data key must be declared (filter or variable) and primitive.
function assertDeclaredEventData(event) {
  const trigger = declarationOf('scene_triggers', event.key);
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const [key, value] of Object.entries(event.data)) {
    assert.ok(declared.includes(key), `${event.key}: data.${key} is not declared`);
    assert.ok(value === null || typeof value !== 'object', `data.${key} must be a primitive`);
  }
}

test('the events fired by the service only carry declared keys', async () => {
  const gladys = createFakeGladys();
  const { service, cloud, clock } = createTestService(gladys);
  await service.refresh();
  cloud.dashboard.devices[0].sensors.find(
    (s) => s?.sensor_code === 'Lightning Strike Count',
  ).last_reading_value = '9';
  clock.now += 3 * 60 * 60 * 1000;
  await service.refresh();
  const keys = new Set(gladys.fake.sceneEvents.map((event) => event.key));
  assert.deepEqual([...keys].sort(), Object.values(SCENE_TRIGGERS).sort());
  for (const event of gladys.fake.sceneEvents) {
    assertDeclaredEventData(event);
  }
  const statusOptions = declarationOf('scene_triggers', 'station_status_changed')
    .fields.find((field) => field.key === 'status')
    .options.map((option) => option.value);
  for (const event of gladys.fake.sceneEvents.filter((e) => e.key === 'station_status_changed')) {
    assert.ok(statusOptions.includes(event.data.status));
  }
});

test('refresh_stations reads the cloud and returns the declared outputs', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  const outputs = await SCENE_ACTIONS.refresh_stations({ gladys, service, fields: {} });
  assert.deepEqual(outputs, { stations: 2, offline: 0 });
  assertDeclaredOutputs('refresh_stations', outputs);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'a scene action never fires a scene event');
});

test('get_station_summary returns the readings of the chosen sensor', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  const outputs = await SCENE_ACTIONS.get_station_summary({
    gladys,
    service,
    fields: { device: gladys.externalIds('sensor', '987654').device },
  });
  assert.equal(outputs.summary, '20 °C · 54 % · SW 16.1 km/h · 1013.2 hPa · 3 mm');
  assert.equal(outputs.temperature, 20);
  assert.equal(outputs.humidity, 54);
  assert.equal(outputs.wind_speed, 16.1);
  assert.equal(outputs.pressure, 1013.2);
  assert.equal(outputs.rainfall, 3);
  assert.equal(outputs.online, true);
  assert.equal(outputs.battery_low, false);
  assert.equal(outputs.last_check_in, '2026-12-01T21:55:00.000+00:00');
  assertDeclaredOutputs('get_station_summary', outputs);
});

test('get_station_summary leaves out what the sensor does not measure', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys, {
    config: normalizeConfig({ ...TEST_CONFIG, units: 'imperial' }),
  });
  const outputs = await SCENE_ACTIONS.get_station_summary({
    gladys,
    service,
    fields: { device: gladys.externalIds('sensor', '123456').device },
  });
  assert.equal(outputs.summary, '68.9 °F');
  assert.equal(outputs.temperature, 68.9);
  assert.equal('humidity' in outputs, false);
  assert.equal(outputs.battery_low, true);
});

test('get_station_summary fails on a sensor that is not in the account', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  await assert.rejects(
    SCENE_ACTIONS.get_station_summary({
      gladys,
      service,
      fields: { device: gladys.externalIds('sensor', '1').device },
    }),
    /Unknown AcuRite sensor/,
  );
});

test('the scene actions answer through the SDK, as Gladys calls them', async () => {
  const gladys = createFakeGladys();
  const { service } = createTestService(gladys);
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler({ gladys, service, fields }));
  }
  const ack = await gladys.fake.sceneAction('refresh_stations', {});
  assert.equal(ack.success, true);
  assert.deepEqual(ack.data.outputs, { stations: 2, offline: 0 });
});
